# Frontend predračuna — tekst ispita uz svaki dio

Ovo je ista forma kao `CreateProformaCommandHandler-objasnjenje.md`, samo za Angular. Koji postojeći ekran kopiraš za svaki dio, i šta na njemu promijeniš, je u `Frontend-predracun-uzorci.md`.

Ispod svakog dijela frontenda stoji **rečenica iz PDF-a**, pa kod koji tu rečenicu zatvara. Kod je isti kao u `RS1_Modul2_Vodic.md`, koraci 11–16. Ovdje je poenta da vidiš *zašto* taj komad postoji.

Frontend ima **42 boda**. Backend listu, paging i lookup **ne pišeš** — starter ih već ima. Ti ih samo spojiš.

| Dio | Fajl | Bodovi |
|-----|------|--------|
| Zamjena demo redova | `proformas.component.ts` + HTML kolone | 6 |
| Paginator 5 / 10 | isti HTML + `pageChanged` | 4 |
| Reactive forma, add/remove | `proforma-add` | 6 |
| Lookup i reset količine | `ngOnInit` + `addItem` | 5 |
| Broj, kupac, napomena max 500 | validatori zaglavlja | 2 |
| Stavke: proizvod i količina 1–1000 | validatori reda | 2 |
| Duplikat proizvoda | validator cijele forme | 2 |
| Napomena kad ima više od 5 stavki | isti validator + revalidacija | 2 |
| Pregled iznosa (cijena nije autoritativna) | `lineAmountFor` / `totalAmount` | 3 |
| Redirect, ostani na grešci, `isSaving` | `save()` | 5 |
| Toast | `save()` i `load()` | 5 |

---

## 1. `create()` — šta uopšte šalješ

**Fajl:** `src/app/api-services/proformas/proformas-api.service.ts`

**Tekst iz ispita**

> POST /Proformas
>
> `{ "number": "PR-0001", "customerName": "Kupac d.o.o.", "note": "opcionalno", "items": [ { "productId": 1, "quantity": 3 } ] }`
>
> Uspjeh vraća novi Id.
>
> Backend prima samo broj, kupca, napomenu i parove ProductId/Quantity. UnitPrice, LineAmount, TotalAmount i ItemsCount ne smiju biti preuzeti iz klijentskog izračuna.

Servis samo pošalje taj JSON i vrati broj. Cijene u body **nema**. Toast ovdje ne ide — toast je u komponenti.

Modeli `CreateProformaRequest` i `CreateProformaItemRequest` već postoje. Imaju samo `number`, `customerName`, `note`, `productId`, `quantity`.

```ts
create(payload: CreateProformaRequest): Observable<number> {
  return this.http.post<number>(this.baseUrl, payload);
}
```

`list()` ne diraš. `GET /Proformas` je već napisan.

---

## 2. Lista — kolone, format, prazno stanje

**Fajl:** `proformas.component.html`

**Tekst iz ispita**

> Prikazati broj predračuna, datum kreiranja, kupca, napomenu, broj stavki i ukupan iznos. Ako napomena ne postoji, prikazati znak -. Iznos prikazati na dvije decimale, datum kao dd.MM.yyyy.
>
> Lista nema edit ni delete akcije niti pregled pojedinačnog predračuna. Iznad liste je dugme Novi predračun.
>
> Lista nakon snimanja: broj stavki i ukupan iznos dolaze s backenda.
>
> Prazna lista predračuna je očekivano stanje na početku.
>
> Lista iz API-ja: FE zamjena demo podataka, sve kolone, format i prazno stanje.

Ovo je **6 bodova**. HTML kolone su već nacrtane. Ne dodaješ Uredi ni Obriši.

Šta je već tačno, pa se ne prepravlja:

| Kolona | Binding | Rečenica iz ispita |
|--------|---------|--------------------|
| Broj predračuna | `row.number` | broj predračuna |
| Datum kreiranja | `date:'dd.MM.yyyy':'UTC'` | datum kao dd.MM.yyyy |
| Kupac | `row.customerName` | kupca |
| Broj stavki | `row.itemsCount` | broj stavki, dolazi s backenda |
| Ukupan iznos | `number:'1.2-2'` + ` KM` | dvije decimale |
| Napomena | `row.note \|\| '-'` | ako napomena ne postoji, znak - |
| Prazna tabela | `Još nema snimljenih predračuna.` | prazna lista nije greška |
| Dugme | `Novi predračun` | iznad liste |

`itemsCount` i `totalAmount` samo iscrtavaš. Ne sabiraš ih u tabeli.

---

## 3. Paginator

**Isti HTML**, klasa `proformas.component.ts`.

**Tekst iz ispita**

> Paginacija na listom prikazu je obaveza.
>
> Povezati list komponentu i paginator s postojećim API-jem: početno 5 redova, opcije 5 i 10, sort CreatedAtUtc opadajuće pa Id opadajuće.
>
> Paginacija: FE paginator koristi dati BE paging, broj rezultata i opcije 5/10.

Sort je već u backend handleru. Na frontendu ga ne pišeš.

Kostur ima goli `<mat-paginator [pageSizeOptions]="[5,10]">`. Spojiš ga:

```html
<mat-paginator
  [length]="totalItems"
  [pageIndex]="pageIndex"
  [pageSize]="pageSize"
  [pageSizeOptions]="[5, 10]"
  (page)="pageChanged($event)">
</mat-paginator>
```

| Atribut | Tekst ispita |
|---------|----------------|
| `[pageSize]="pageSize"` i `pageSize = 5` | početno 5 redova |
| `[pageSizeOptions]="[5, 10]"` | opcije 5 i 10 |
| `[length]="totalItems"` | broj rezultata (ukupno u bazi, ne redovi na ovoj strani) |
| `(page)` | klik na strelicu ili promjena veličine ponovo zove API |

Material broji stranice od **0**. Backend `paging.page` broji od **1**. Zato u `load()` ide `pageIndex + 1`.

---

## 4. Lista u TypeScriptu — skini DEMO

**Fajl:** `proformas.component.ts`

**Tekst iz ispita**

> U bazi nema početnih predračuna. Prazna lista je očekivana. Frontend demo redovi nisu stvarni predračuni i moraju se zamijeniti podacima API-ja.
>
> Prikaz prazne liste nije greška. Za test paginga potrebno je snimiti više od pet predračuna, a ne zadržati hardkodirane demo redove.
>
> GET /Proformas?paging.page=1&paging.pageSize=5

DEMO-0001 i DEMO-0002 brišeš. `rows` počinje prazan. `ngOnInit` zove `load()`.

```ts
rows: ListProformasQueryDto[] = [];
totalItems = 0;
pageSize = 5;
pageIndex = 0;
isLoading = false;

load(): void {
  const request = new ListProformasRequest();
  request.paging.page = this.pageIndex + 1;
  request.paging.pageSize = this.pageSize;

  this.isLoading = true;
  this.api.list(request).subscribe({
    next: (res) => {
      this.rows = res.items;
      this.totalItems = res.totalItems;
      this.isLoading = false;
    },
    error: (err) => {
      this.isLoading = false;
      this.toaster.error(getErrorMessage(err));
    },
  });
}
```

Prazan `res.items` **nije** toast. Tekst ispita kaže da prazna lista nije greška. Toast na listi ide samo kad `GET` padne.

`pageChanged` upiše novi `pageIndex` i `pageSize`, pa opet `load()`.

`add()` ide na `/admin/proformas/add`. To je dugme **Novi predračun**.

---

## 5. Forma — zaglavlje, jedna prazna stavka, add/remove

**Fajl:** `proforma-add.component.ts` i HTML.

**Tekst iz ispita**

> Frontend: upotreba Reactive Forms prilikom kreiranja i update-a entiteta (obavezno).
>
> Zaglavlje sadrži broj predračuna, kupca i napomenu. Početno postoji jedna prazna stavka. Svaka stavka sadrži:
>
> - proizvod iz pripremljenog API lookupa;
> - jediničnu cijenu, samo za prikaz;
> - količinu, korisnički unos;
> - iznos stavke, samo za prikaz.
>
> Korisnik može dodavati i uklanjati stavke. Prazna kolekcija se ne može snimiti.
>
> II modul nema brisanje predračuna niti zahtjev za potvrdnim modalom. Uklanjanje reda iz forme ne zahtijeva modal.
>
> Reactive forma: povezivanje master/child kontrola i add/remove toka.

Ovo je **6 bodova**. Layout, `FormArray` i dugmad Dodaj/Ukloni već postoje. Ti dodaš validatore i ponašanje.

`constructor` već zove `addItem()`. To je „početno jedna prazna stavka“.

Ukloni (`removeItem`) samo vadi red iz forme. Nema dijaloga. Nema brisanja predračuna iz baze, jer predračun još nije snimljen.

HTML već veže:

- `formControlName="number"`, `customerName`, `note` — zaglavlje
- `formArrayName="items"` i `[formGroupName]="i"` — djeca
- `formControlName="productId"` i `quantity` — unos
- `productFor(i)` i `lineAmountFor(i)` — samo prikaz

Jedinična cijena i iznos stavke nisu inputi. Korisnik ih ne kuca.

---

## 6. Validatori zaglavlja

**Tekst iz ispita**

> Broj predračuna: nakon Trim 5–20 znakova i počinje sa PR- (case-sensitive).
>
> Kupac: obavezan, nakon Trim najviše 200 znakova.
>
> Napomena: nakon Trim najviše 500 znakova.
>
> Zaglavlje: FE/BE broj, kupac, max500 napomena, Trim i backend uniqueness.

Frontend dio ovoga je **2 boda**. Jedinstvenost broja **nije** frontend posao.

> Ne traži se frontend uniqueness endpoint niti DB unique indeks.
>
> Backend provjerava jedinstvenost broja među neobrisanim predračunima, Trim i case-insensitive, u handleru. Dupli broj vraća HTTP 409.

`PR-0001` i `pr-0001` na frontu nisu isto: prefiks je case-sensitive, `pr-0001` je neispravna forma (400). Ako backend već ima `PR-0001`, a ti pošalješ `pr-0001`, validator te zaustavi prije slanja. Ako pošalješ `PR-0001` koji već postoji, forma je formalno ispravna, a **409** stigne sa servera i ide u toast.

```ts
function prNumberValidator(control: AbstractControl): ValidationErrors | null {
  const v = (control.value ?? '').toString().trim();
  if (!v) return { required: true };
  if (v.length < 5 || v.length > 20) return { length: true };
  if (!v.startsWith('PR-')) return { prefix: true };
  return null;
}

function customerValidator(control: AbstractControl): ValidationErrors | null {
  const v = (control.value ?? '').toString().trim();
  if (!v) return { required: true };
  if (v.length > 200) return { maxlength: true };
  return null;
}

function noteMaxValidator(control: AbstractControl): ValidationErrors | null {
  const v = (control.value ?? '').toString().trim();
  if (v.length > 500) return { maxlength: true };
  return null;
}
```

Hint u HTML-u već piše `5-20 znakova, prefiks PR-`. Brojač napomene već piše `0/500`. Prazna napomena ovdje prolazi. Obavezna postaje tek kad ima više od pet stavki — to je sljedeće pravilo, ne ovaj validator.

`Trim` radiš i u validatoru (da razmaci ne produže broj) i u `save()` prije POST-a, jer ispit gleda vrijednost **nakon Trim**.

---

## 7. Validatori stavke

**Tekst iz ispita**

> Najmanje jedna stavka.
>
> Proizvod: obavezan i pozitivan ProductId; backend provjerava postojanje neobrisanog proizvoda.
>
> Količina: obavezna, cijeli broj od 1 do 1000 uključivo.
>
> Validacija stavki: FE/BE min1, obavezan i postojeći proizvod, cijeli broj 1–1000.

Frontend dio je **2 boda**. „Proizvod postoji u bazi“ radi backend (400). Front samo traži da je proizvod odabran (`Validators.required` na `productId`) i da je količina cijeli broj 1–1000.

```ts
function integerQuantityValidator(control: AbstractControl): ValidationErrors | null {
  const v = control.value;
  if (v === null || v === undefined || v === '') return { required: true };
  if (!Number.isInteger(Number(v))) return { integer: true };
  const n = Number(v);
  if (n < 1 || n > 1000) return { range: true };
  return null;
}
```

Prazna kolekcija (nema nijednog reda) je isto „najmanje jedna stavka“:

```ts
function atLeastOneItem(control: AbstractControl): ValidationErrors | null {
  const items = control.get('items') as FormArray | null;
  if (!items || items.length < 1) return { emptyItems: true };
  return null;
}
```

Poruka ista kao na backendu: `Predračun mora imati najmanje jednu stavku.`

`0`, `1.5`, prazno polje i `1001` ne prolaze. `1` i `1000` prolaze.

---

## 8. Duplikat proizvoda

**Tekst iz ispita**

> Jedan proizvod smije se pojaviti najviše jednom u istom predračunu. Duplikat se odbija; nema automatskog spajanja i ništa se ne snima.
>
> Duplikat proizvoda: grupna FE/BE provjera, bez spajanja i bez snimanja konflikta.
>
> Duplikat proizvoda: greška forme, količina izmijenjenog reda je resetovana.

Ovo je **2 boda** na frontu. Provjera je na **cijeloj formi**, ne na jednom redu, jer jedan red ne zna za drugi.

```ts
function duplicateProductsValidator(control: AbstractControl): ValidationErrors | null {
  const items = control.get('items') as FormArray | null;
  if (!items) return null;
  const ids = items.controls
    .map(c => c.get('productId')?.value)
    .filter((id): id is number => id != null && id !== '');
  if (ids.length !== new Set(ids).size) return { duplicateProducts: true };
  return null;
}
```

Dva reda sa istim proizvodom ostaju dva reda. Količine se ne sabiraju. `Sačuvaj` je sivo, pa se ništa ne pošalje. Ako backend ipak dobije duplikat, vrati 409 i ništa ne snimi — to je handler, ne ova funkcija.

Poruka u HTML-u, na TODO ispod stavki:

```html
@if (form.hasError('duplicateProducts') && form.touched) {
  <div class="form-error">
    <mat-icon>error</mat-icon>
    Isti proizvod se ne smije pojaviti više puta.
  </div>
}
```

---

## 9. Napomena kad ima više od pet stavki

**Tekst iz ispita**

> Ako predračun ima više od pet stavki, napomena mora sadržavati barem jedan ne-whitespace znak nakon Trim. Pravilo zavisi isključivo od broja stavki.
>
> Napomena kod većeg predračuna: FE revalidacija i BE pravilo za predračun sa više od pet stavki.
>
> Račun i validacija napomene osvježavaju se nakon add/remove i promjene unosa.

Frontend dio je **2 boda**. 5 stavki bez napomene prolazi. 6 bez napomene ne prolazi. 6 sa razmacima i dalje ne prolazi, jer poslije Trim ne ostane nijedan znak.

```ts
function noteRequiredWhenManyItems(control: AbstractControl): ValidationErrors | null {
  const items = control.get('items') as FormArray | null;
  const note = (control.get('note')?.value ?? '').toString().trim();
  if (items && items.length > 5 && !note) return { noteRequired: true };
  return null;
}
```

„Revalidacija“ znači: poslije `addItem`, `removeItem` i promjene količine ili proizvoda zoveš `this.form.updateValueAndValidity()`. Inače forma i dalje misli da je napomena ok iako si upravo dodala šesti red.

```html
@if (form.hasError('noteRequired') && form.touched) {
  <div class="form-error">
    <mat-icon>error</mat-icon>
    Napomena je obavezna kada predračun ima više od pet stavki.
  </div>
}
```

Placeholder na napomeni već kaže da je obavezna preko 5 stavki. To je hint, ne validator. Validator je funkcija iznad.

Grupa se pravi ovako. Duplikat, prazna lista i napomena stoje na **formi**, ne na jednom polju:

```ts
readonly form = this.fb.group(
  {
    number: ['', [prNumberValidator]],
    customerName: ['', [customerValidator]],
    note: ['', [noteMaxValidator]],
    items: this.fb.array<FormGroup>([]),
  },
  { validators: [atLeastOneItem, duplicateProductsValidator, noteRequiredWhenManyItems] },
);
```

---

## 10. Lookup i promjena proizvoda

**Tekst iz ispita**

> GET /ExamProducts/lookup i ExamProductsApiService.lookup() vraćaju sve neobrisane proizvode bez paginacije: id, name, price, stockQuantity.
>
> Lookup i promjena proizvoda: učitavanje proizvoda, readonly podaci i reset unosa izmijenjenog reda.
>
> Promjena proizvoda u redu osvježava prikazanu cijenu i briše prethodno unesenu količinu tog reda. Ponovni izbor istog Id-a ne resetuje unos. Promjena proizvoda ne utiče na druge redove ni na zaglavlje.

Ovo je **5 bodova**.

```ts
ngOnInit(): void {
  this.productsApi.lookup().subscribe({
    next: (items) => (this.products = items),
    error: (err) => this.toaster.error(getErrorMessage(err)),
  });
}
```

Dropdown čita `products`. Cijena se ne kuca: `productFor(i)` nađe proizvod i HTML ispiše `price`. Dok proizvod nije odabran, HTML već crta `-`.

Reset je samo u **tom** redu. `previousId` pamti šta je bilo odabrano. Ako je novi Id drugačiji, količina tog reda se briše. Ako Angular javi isti Id ponovo, količina ostaje. Drugi redovi i broj/kupac/napomena se ne diraju.

```ts
addItem(): void {
  const group = this.fb.group({
    productId: [null as number | null, [Validators.required]],
    quantity: [null as number | null, [integerQuantityValidator]],
  });

  let previousId = group.controls.productId.value;
  group.controls.productId.valueChanges.subscribe((id) => {
    if (id !== previousId) {
      group.controls.quantity.reset(null);
      previousId = id;
    }
    this.form.updateValueAndValidity();
  });

  group.controls.quantity.valueChanges.subscribe(() => {
    this.form.updateValueAndValidity();
  });

  this.items.push(group);
  this.form.updateValueAndValidity();
}
```

`removeItem` i dalje samo `removeAt`, pa `updateValueAndValidity()`. Nema modala.

`stockQuantity` lookup vraća, ali predračun zalihu ne dira. Na formi je ne prikazuješ kao unos i ne šalješ je.

---

## 11. Pregled iznosa

**Tekst iz ispita**

> Frontend računa pregled iznosa iz učitanog lookupa i trenutno unesenih količina. Za nepotpun red prikazati znak -, bez pretpostavljene količine. Ukupan pregled prikazati kada su svi redovi kompletni.
>
> Snimak i račun stavke: FE pregled (3), BE snimak cijene i autoritativni izračun (7).
>
> Frontend koristi lookup podatke za pregled i disabled dugme Sačuvaj dok forma nije ispravna. Backend ponovo provjerava podatke iz baze; cijena koju klijent prikazuje nije autoritativna.
>
> Pregled iznosa: 150,00 × 2 i 20,00 × 3 daju ukupno 360,00 KM.

Frontend dio je **3 boda**. To je samo prikaz. U bazu ide cijena koju handler pročita iz `Product.Price`.

```ts
productFor(index: number): ExamProductLookupItem | undefined {
  const id = this.items.at(index).controls['productId'].value;
  return this.products.find(p => p.id === id);
}

lineAmountFor(index: number): number | null {
  const product = this.productFor(index);
  const quantity = this.items.at(index).controls['quantity'].value;
  if (!product || quantity === null || quantity === undefined || quantity === '') {
    return null;
  }
  const q = Number(quantity);
  if (!Number.isInteger(q) || q < 1) return null;
  return Math.round(product.price * q * 100) / 100;
}

totalAmount(): number | null {
  if (this.items.length === 0) return null;
  let sum = 0;
  for (let i = 0; i < this.items.length; i++) {
    const line = this.lineAmountFor(i);
    if (line === null) return null;
    sum += line;
  }
  return Math.round(sum * 100) / 100;
}
```

`null` HTML već pretvara u `-`. Ne smiješ staviti količinu 1 kad je polje prazno — ispit kaže „bez pretpostavljene količine“.

Dok je ijedan red bez proizvoda ili bez količine, ukupno je `-`, čak i ako drugi redovi imaju iznos.

Primjer iz PDF-a: Monitor 150 × 2 = 300, Tastatura 20 × 3 = 60, ukupno **360,00 KM**. Na listi poslije snimanja taj 360 mora doći iz `totalAmount` sa backenda, ne iz ove funkcije.

---

## 12. Dugme Sačuvaj i poruke na formi

**Fajl:** `proforma-add.component.html`

**Tekst iz ispita**

> Frontend koristi lookup podatke za pregled i disabled dugme Sačuvaj dok forma nije ispravna.
>
> Tokom slanja dugme Sačuvaj mora biti onemogućeno.

TODO u HTML-u traži tri poruke: duplikat, napomena, prazna kolekcija. Tekstovi su isti kao 409/400 poruke na backendu, da toast i forma govore istu rečenicu.

```html
@if (form.hasError('emptyItems') && form.touched) {
  <div class="form-error">
    <mat-icon>error</mat-icon>
    Predračun mora imati najmanje jednu stavku.
  </div>
}
@if (form.hasError('duplicateProducts') && form.touched) {
  <div class="form-error">
    <mat-icon>error</mat-icon>
    Isti proizvod se ne smije pojaviti više puta.
  </div>
}
@if (form.hasError('noteRequired') && form.touched) {
  <div class="form-error">
    <mat-icon>error</mat-icon>
    Napomena je obavezna kada predračun ima više od pet stavki.
  </div>
}
```

```html
<button
  mat-flat-button
  color="primary"
  type="submit"
  [disabled]="form.invalid || isSaving">
  <mat-icon>save</mat-icon>Sačuvaj predračun
</button>
```

`form.invalid` pokriva „dok forma nije ispravna“. `isSaving` pokriva „tokom slanja“.

---

## 13. Snimanje, toast, ostani ili se vrati

**Tekst iz ispita**

> Za svaku uspješnu akciju ili grešku korisniku je potrebno prikazati toast message.
>
> Toast: uspjeh, validacija i poslovni konflikti iz komponente.
>
> Komponenta prikazuje toast; interceptor samo loguje i prosljeđuje grešku. Može se koristiti postojeći getErrorMessage() helper.
>
> Nakon uspjeha vratiti se na listu i prikazati novi predračun. Pri grešci ostati na formi, sačuvati unose, prikazati toast i ponovo omogućiti pokušaj nakon ispravke.
>
> Tok i stanje forme: redirect pri uspjehu, čuvanje unosa pri grešci i isSaving oporavak.
>
> Osnovna validacija vraća 400. Dupli broj, ponovljen proizvod i nedostajuća napomena vraćaju 409 sa razumljivom porukom.

Tok i `isSaving` su **5 bodova**. Toast je još **5**.

```ts
save(): void {
  if (this.form.invalid || this.isSaving) {
    this.form.markAllAsTouched();
    this.items.controls.forEach(c => c.markAllAsTouched());
    return;
  }

  this.isSaving = true;
  const v = this.form.getRawValue();

  this.api.create({
    number: (v.number ?? '').trim(),
    customerName: (v.customerName ?? '').trim(),
    note: (v.note ?? '').trim() || null,
    items: (v.items ?? []).map((item: any) => ({
      productId: Number(item.productId),
      quantity: Number(item.quantity),
    })),
  }).subscribe({
    next: () => {
      this.isSaving = false;
      this.toaster.success('Predračun je snimljen.');
      this.router.navigate(['/admin/proformas']);
    },
    error: (err) => {
      this.isSaving = false;
      this.toaster.error(getErrorMessage(err));
    },
  });
}
```

Šta koja grana radi:

| Šta se desi | Šta ispit traži | Šta kod uradi |
|-------------|-----------------|---------------|
| Klik na neispravnu formu | forma nije spremna | `markAllAsTouched`, nema POST-a, unosi ostaju |
| Uspjeh | toast + nazad na listu, novi red se vidi | `toaster.success`, `navigate` na `/admin/proformas` |
| 400 ili 409 | ostani, sačuvaj unose, toast, dugme opet živo | nema `navigate`, `isSaving = false`, `getErrorMessage` |
| Dupli klik dok traje slanje | dugme ugašeno | `isSaving` je true, drugi `save()` se prekine |

Na grešci **ne** resetuješ formu. Korisnik ispravi broj ili napomenu i pošalje opet.

`cancel()` samo ide nazad na listu, bez toasta i bez POST-a. Odustani nije „uspješna akcija“.

Interceptor ne pravi toast. Zato `toaster.error` mora stajati u `error` callbacku. `getErrorMessage` pročita poruku sa 400 i 409, pa korisnik vidi rečenicu sa servera (`Broj predračuna već postoji.` i ostale), ne prazan toast.

Payload i dalje nema `unitPrice`, `lineAmount`, `totalAmount`, `itemsCount`. To je ista rečenica kao u koraku 1.
