# Create handler za predračun — objašnjeno polako

Ovo je fajl koji se pokrene kad neko pritisne **Sačuvaj** na novom predračunu.

U ruke dobije ono što je korisnik upisao (`request`). Na kraju ili snimi predračun u bazu i vrati njegov `Id`, ili baci grešku i **ništa ne snimi**.

Zamisli narudžbu u kafiću:

- broj računa
- ime gosta
- napomena
- lista pića (koje piće i koliko komada)

Handler provjeri da li je ta narudžba dozvoljena, izračuna cijenu svake stavke i ukupan iznos, pa tek onda kaže bazi „sačuvaj“.

---

## Prvo: šta uopšte stiže u `request`

**Tekst iz ispita**

> Backend prima samo broj, kupca, napomenu i parove ProductId/Quantity. UnitPrice, LineAmount, TotalAmount i ItemsCount ne smiju biti preuzeti iz klijentskog izračuna.
>
> Backend ponovo provjerava podatke iz baze; cijena koju klijent prikazuje nije autoritativna.

Korisnik **ne šalje cijene**. Šalje samo:

| Polje | Primjer | Šta je |
|-------|---------|--------|
| `Number` | `PR-0007` | broj predračuna |
| `CustomerName` | `Ana Anić` | kupac |
| `Note` | `hitno` ili prazno | napomena, smije biti prazna |
| `Items` | lista | svaka stavka ima `ProductId` i `Quantity` |

Cijenu proizvod već ima u bazi (`Product.Price`). Handler je sam pročita. Zato klijent ne može lagati cijenu.

---

## Vrh fajla

```csharp
using FluentValidation.Results;
using Market.Domain.Entities.Sales;
```

Dva „uvoza“, da kompajler nađe klase koje nisu u istom folderu.

- `FluentValidation.Results` treba jer kasnije pišeš `ValidationFailure`. To je kutija u koju staviš tekst greške za HTTP **400**.
- `Market.Domain.Entities.Sales` treba jer ovdje praviš `ProformaEntity` i `ProformaItemEntity`. To su tablice predračuna i njegovih stavki.

```csharp
namespace Market.Application.Modules.Sales.Proformas.Commands.Create;
```

Adresa ovog fajla. Mora se poklapati sa folderom, inače drugi fajlovi ne nađu klasu.

```csharp
public sealed class CreateProformaCommandHandler(IAppDbContext ctx)
    : IRequestHandler<CreateProformaCommand, int>
```

Čitaj ovako:

- Ovo je klasa koja **radi posao** kreiranja.
- `ctx` je baza. Preko nje čitaš `Proformas`, `Products`, `ProformaItems` i na kraju zoveš `SaveChangesAsync`.
- `IRequestHandler<CreateProformaCommand, int>` znači: „kad stigne naredba Create, ja je odradim i vratim cijeli broj“. Taj broj je `Id` novog predračuna.

`sealed` samo kaže da niko ne smije naslijediti ovu klasu. Za ispit nije bitno.

---

## Metoda `Handle`

```csharp
public async Task<int> Handle(CreateProformaCommand request, CancellationToken ct)
```

Ovo je jedina metoda. Tu je cijela priča.

- `async` / `await` = „sačekaj bazu, ne blokiraj nit“. Svaki poziv bazi ima `await` i na kraju `ct` (da se prekine ako korisnik odustane).
- `request` = podaci sa forme.
- Povratni tip `int` = novi Id.

---

## 1. Očisti tekst

**Tekst iz ispita**

> Broj predračuna: nakon Trim 5–20 znakova i počinje sa PR- (case-sensitive).
>
> Kupac: obavezan, nakon Trim najviše 200 znakova.
>
> Napomena: nakon Trim najviše 500 znakova.
>
> Backend provjerava jedinstvenost broja među neobrisanim predračunima, Trim i case-insensitive, u handleru.
>
> Ako predračun ima više od pet stavki, napomena mora sadržavati barem jedan ne-whitespace znak nakon Trim.

Dužinu, prefiks `PR-` i maksimalan broj znakova radi validator, prije nego što ovaj kod krene. Ove tri linije samo skidaju razmake, jer ispit kaže da se sve gleda **nakon Trim**.

```csharp
var number = request.Number.Trim();
var customerName = request.CustomerName.Trim();
var note = string.IsNullOrWhiteSpace(request.Note) ? null : request.Note.Trim();
```

`Trim()` skida razmake sa početka i kraja.

- `"  PR-0007  "` postane `"PR-0007"`.
- `"  Ana  "` postane `"Ana"`.

Treći red je if u jednoj liniji:

- ako je napomena `null`, `""` ili samo razmaci → sačuvaj `null` (nema napomene)
- inače sačuvaj očišćen tekst

U bazu ide ova očišćena verzija, ne sirovi unos.

---

## 2. Da li broj već postoji

**Tekst iz ispita**

> Backend provjerava jedinstvenost broja među neobrisanim predračunima, Trim i case-insensitive, u handleru. Dupli broj vraća HTTP 409. Ne traži se frontend uniqueness endpoint niti DB unique indeks.
>
> Osnovna validacija vraća 400. Dupli broj, ponovljen proizvod i nedostajuća napomena vraćaju 409 sa razumljivom porukom.
>
> Ako je bilo koja stavka neispravna, proizvod ne postoji, broj je dupli, isti proizvod je naveden dvaput ili nedostaje napomena za predračun sa više od pet stavki, ne smije se snimiti ni roditelj ni stavke.

```csharp
var numberExists = await ctx.Proformas
    .AnyAsync(x => x.Number.ToLower() == number.ToLower(), ct);

if (numberExists)
    throw new MarketConflictException("Broj predračuna već postoji.");
```

`AnyAsync` pita bazu: „ima li ijedan predračun sa ovim brojem?“ Vraća `true` ili `false`.

`ToLower()` na obje strane znači da `PR-0007` i `pr-0007` broje kao **isti** broj.

Obrisani predračuni se ne vide. Globalni filter već izbacuje `IsDeleted = true`, pa se broj obrisanog predračuna smije ponovo koristiti.

Ako broj postoji, `throw` prekida metodu. Ništa ispod se ne izvrši i ništa se ne snimi.

`MarketConflictException` postaje HTTP **409**. 409 = „podaci su formalno ok, ali poslovno ne smiju proći“.

---

## 3. Isti proizvod dva puta u listi

**Tekst iz ispita**

> Jedan proizvod smije se pojaviti najviše jednom u istom predračunu. Duplikat se odbija; nema automatskog spajanja i ništa se ne snima.
>
> Duplikat proizvoda: grupna FE/BE provjera, bez spajanja i bez snimanja konflikta.
>
> Ponovljen proizvod vraća 409 sa razumljivom porukom.

```csharp
var productIds = request.Items.Select(i => i.ProductId).ToList();
if (productIds.Count != productIds.Distinct().Count())
    throw new MarketConflictException("Isti proizvod se ne smije pojaviti više puta u predračunu.");
```

Prvi red iz liste stavki izvuče samo Id-eve proizvoda.

Primjer: stavke su Tastatura, Miš, Tastatura.

- `productIds` = `[3, 7, 3]`
- `Count` = 3
- `Distinct()` izbaci duplikate → `[3, 7]`, count = 2
- 3 nije jednako 2 → 409

Ne spajaš količine. Dva reda istog proizvoda su greška, tačka.

---

## 4. Više od 5 stavki traži napomenu

**Tekst iz ispita**

> Ako predračun ima više od pet stavki, napomena mora sadržavati barem jedan ne-whitespace znak nakon Trim. Pravilo zavisi isključivo od broja stavki.
>
> FE revalidacija i BE pravilo za predračun sa više od pet stavki.
>
> Nedostajuća napomena vraća 409 sa razumljivom porukom. Ne smije se snimiti ni roditelj ni stavke.

```csharp
if (request.Items.Count > 5 && string.IsNullOrWhiteSpace(note))
{
    throw new MarketConflictException(
        "Napomena je obavezna kada predračun ima više od pet stavki.");
}
```

Dva uslova moraju biti **oba** tačna (`&&`):

1. stavki ima 6 ili više
2. napomena je prazna (gore smo je već sveli na `null` ako je bila samo razmak)

5 stavki bez napomene prolazi. 6 bez napomene ne prolazi. 6 sa napomenom prolazi.

Opet 409, i opet se ništa ne snima.

---

## 5. Učitaj proizvode iz baze

**Tekst iz ispita**

> Proizvod: obavezan i pozitivan ProductId; backend provjerava postojanje neobrisanog proizvoda.
>
> Za svaku stavku backend čita trenutno stanje iz baze.
>
> Backend ponovo provjerava podatke iz baze; cijena koju klijent prikazuje nije autoritativna.

```csharp
var products = await ctx.Products
    .Where(p => productIds.Contains(p.Id))
    .ToListAsync(ct);

var productsMap = products.ToDictionary(p => p.Id);
```

Jedan upit: „daj mi sve proizvode čiji je Id u mojoj listi“.

Ako si tražila Id-eve 3 i 7, a u bazi postoji samo 3, lista `products` ima jedan element. Nedostajući se ovdje još ne javlja — to radi sljedeća petlja.

`ToDictionary` pravi rječnik: ključ je Id, vrijednost je cijeli proizvod (ime, cijena, zaliha…).

Poslije pišeš `productsMap[3]` i odmah dobiješ taj proizvod, bez nove pretrage po listi.

Obrisan proizvod ne uđe u rezultat, jer i proizvodi imaju filter `IsDeleted = false`. Za handler je to isto kao da ne postoji.

---

## 6. Ako neki proizvod ne postoji — 400

**Tekst iz ispita**

> Osnovna validacija vraća 400.
>
> Nepostojeći ProductId u stavci je 400; greška ne smije završiti kao FK ili 500 izuzetak.
>
> Ako je bilo koja stavka neispravna ili proizvod ne postoji, ne smije se snimiti ni roditelj ni stavke.

```csharp
foreach (var item in request.Items)
{
    if (!productsMap.ContainsKey(item.ProductId))
    {
        throw new ValidationException(new[]
        {
            new ValidationFailure(
                nameof(item.ProductId),
                $"Proizvod {item.ProductId} ne postoji.")
        });
    }
}
```

`foreach` ide stavku po stavku.

`ContainsKey` pita: „ima li ovaj Id u rječniku?“ `!` znači „nema“.

Ako nema, baca se `ValidationException`. To je HTTP **400**, ne 409. Razlog: „proizvod ne postoji“ spada u osnovnu provjeru podataka, kao prazno polje. Dupli broj i dupla stavka su poslovna pravila, zato su 409.

`ValidationFailure` je jedna greška: ime polja + poruka. Poruka ubaci stvarni broj, npr. `Proizvod 99 ne postoji.`

Zašto ne `new ValidationException("tekst")`? Postojeći handler grešaka čita **listu** `Errors`. Običan string tu listu ostavi praznu i toast ispadne prazan. Zato se greška pakuje u `ValidationFailure`.

Čim jedna stavka padne, metoda staje. Ostale se ne provjeravaju i ništa se ne snima.

---

## 7. Napravi prazan predračun

**Tekst iz ispita**

> UnitPrice, LineAmount, TotalAmount i ItemsCount ne smiju biti preuzeti iz klijentskog izračuna.
>
> Dozvoljeno je koristiti tracked EF entitete i jedan SaveChangesAsync nakon svih provjera.

Nule su privremene. Pravi `ItemsCount` i `TotalAmount` dolaze tek kad se stavke izračunaju, u koraku 9.

```csharp
var proforma = new ProformaEntity
{
    Number = number,
    CustomerName = customerName,
    Note = note,
    ItemsCount = 0,
    TotalAmount = 0m
};

ctx.Proformas.Add(proforma);
```

Ovo je objekat u memoriji, još nije u bazi. `Id` mu je još 0. Baza ga dodijeli tek na `SaveChanges`.

`ItemsCount = 0` i `TotalAmount = 0m` su privremene nule. Pravi brojevi se upišu na dnu, kad se saberu stavke.

`0m` je decimalna nula. Slovo `m` drži novac u `decimal`, ne u `double`. `double` zna zeznuti 0.1 + 0.2.

`Add` kaže EF-u: „kad budemo snimali, ubaci ovaj red u tablicu Proformas“. Još nema SQL-a.

---

## 8. Svaka stavka: cijena, iznos, zbir

**Tekst iz ispita**

> Za svaku stavku čuva se proizvod, količina, jedinična cijena u trenutku izrade i iznos stavke.
>
> Za svaku stavku backend čita trenutno stanje iz baze:
>
> - UnitPrice = Product.Price (redovna cijena, bez popusta)
> - LineAmount = Round(Quantity * UnitPrice, 2, AwayFromZero)
>
> Predračun ne mijenja stanje zalihe. Ne koriste se narudžbe, plaćanja ni popusti. Ne mijenjati Product.Price ni Product.StockQuantity.
>
> Historijske stavke ostaju snimci i ne preračunavaju se ako se kasnije promijeni cijena proizvoda.
>
> Primjer: proizvod cijene 20,00 i količina 3 daju LineAmount 60,00.

```csharp
decimal total = 0m;
foreach (var item in request.Items)
{
    var product = productsMap[item.ProductId];
    var unitPrice = product.Price;
    var lineAmount = Math.Round(
        item.Quantity * unitPrice,
        2,
        MidpointRounding.AwayFromZero);

    ctx.ProformaItems.Add(new ProformaItemEntity
    {
        Proforma = proforma,
        ProductId = product.Id,
        Quantity = item.Quantity,
        UnitPrice = unitPrice,
        LineAmount = lineAmount
    });

    total += lineAmount;
}
```

`total` je džep u koji sabiraš. Kreće od nule.

Za svaku stavku:

1. Uzmi proizvod iz rječnika. Ovaj put sigurno postoji, petlja iznad je već viknula ako ne postoji.
2. `unitPrice` je cijena **iz baze u ovom trenutku**. Ne iz forme. Ako proizvod sutra poskupi, ovaj predračun i dalje pamti staru cijenu, jer je upisana u stavku.
3. `lineAmount` = količina × cijena, zaokruženo na 2 decimale.
   - `AwayFromZero` znači da .5 ide dalje od nule: 1.125 → 1.13.
   - Primjer: cijena 20.00 i količina 3 → 60.00.
4. Napravi red stavke i reci EF-u da ga ubaci.
5. Dodaj taj iznos u `total`.

### Zašto `Proforma = proforma`, a ne `ProformaId = proforma.Id`

Predračun još nema Id. Id nastane tek kad baza sačuva red. Zato stavci daš **cijeli objekat** roditelja. EF pri snimanju prvo sačuva predračun, dobije Id, pa taj Id upiše u stavku. Jedan `SaveChanges` odradi oba.

Da staviš `ProformaId = proforma.Id`, upisao bi 0 i veza bi bila kriva.

---

## 9. Upisi koliko stavki i koliki je zbir

**Tekst iz ispita**

> Za roditelja postaviti:
>
> - ItemsCount = broj stavki
> - TotalAmount = suma svih LineAmount
>
> Primjer: uz drugu stavku od 300,00 dobija se TotalAmount 360,00 i ItemsCount 2.
>
> Lista nakon snimanja: broj stavki i ukupan iznos dolaze s backenda.

```csharp
proforma.ItemsCount = request.Items.Count;
proforma.TotalAmount = total;
```

Sad znaš tačne brojeve, pa prepišeš one nule.

- `ItemsCount` = koliko redova ima lista (ne zbir količina). Tri stavke, čak i ako je količina 10+2+1, i dalje su 3 stavke.
- `TotalAmount` = zbir svih `lineAmount`.

Primjer: prva stavka 60.00, druga 300.00 → `TotalAmount` 360.00, `ItemsCount` 2.

Ova dva polja se ne računaju svaki put iznova na listi. Snime se, da lista može da ih pročita.

---

## 10. Jedno snimanje i vrati Id

**Tekst iz ispita**

> Dozvoljeno je koristiti tracked EF entitete i jedan SaveChangesAsync nakon svih provjera. Nije potrebno praviti vlastiti transakcijski framework.
>
> Ako je bilo koja stavka neispravna, proizvod ne postoji, broj je dupli, isti proizvod je naveden dvaput ili nedostaje napomena za predračun sa više od pet stavki, ne smije se snimiti ni roditelj ni stavke.
>
> CreatedAtUtc = serversko UTC sada.
>
> Zaliha proizvoda se ne mijenja.
>
> Uspjeh vraća novi Id.
>
> Snimanje: roditelj i stavke zajedno, atomičnost; zaliha se ne mijenja.

```csharp
await ctx.SaveChangesAsync(ct);
return proforma.Id;
```

Tek ovdje ide SQL. U jednom potezu:

- insert predračuna
- insert svih stavki
- `CreatedAtUtc` stavi interceptor sam, ne ti

Ako bilo šta od ovoga padne, baza baci cijelu grupu. Ne ostane predračun bez stavki. Zato su svi `throw` bili **prije** ovog reda.

`return proforma.Id` pošalje novi broj nazad kontroleru. Kontroler ga vrati frontendu (201).

`CreatedAtUtc` ne diraš. Ni `StockQuantity`. Predračun ne skida zalihu.

---

## Redoslijed, da zapamtiš

Sve provjere idu prije bilo kojeg `Add`:

1. Trim.
2. Broj već postoji → 409.
3. Isti proizvod dva puta → 409.
4. Više od 5 stavki i nema napomene → 409.
5. Proizvod ne postoji → 400.
6. Tek onda objekti, cijene, zbir.
7. Jedan `SaveChangesAsync`.

Ako padne korak 2, koraci 3–7 se ne dešavaju.

---

## Šta korisnik vidi

**Tekst iz ispita**

> Osnovna validacija vraća 400. Dupli broj, ponovljen proizvod i nedostajuća napomena vraćaju 409 sa razumljivom porukom. Nepostojeći ProductId u stavci je 400; greška ne smije završiti kao FK ili 500 izuzetak.
>
> Komponenta prikazuje toast; interceptor samo loguje i prosljeđuje grešku. Može se koristiti postojeći getErrorMessage() helper.

| Situacija | HTTP | Poruka |
|-----------|------|--------|
| Broj već postoji | 409 | Broj predračuna već postoji. |
| Dupli proizvod u listi | 409 | Isti proizvod se ne smije pojaviti više puta u predračunu. |
| 6+ stavki bez napomene | 409 | Napomena je obavezna kada predračun ima više od pet stavki. |
| Proizvod ne postoji ili je obrisan | 400 | Proizvod {id} ne postoji. |
| Sve prošlo | 201 | novi Id |

400 i 409 toast na frontendu treba pokazati **ovu** rečenicu, ne „nešto je pošlo po zlu“.
