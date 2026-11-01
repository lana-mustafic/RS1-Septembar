# Modul 1 — backend ispravke

Kod ispod je samo bilješka. U projektu još ništa nije mijenjano.

Tri stvari nose bodove: današnji datum nije uračunat kao aktivan, update sabira pogrešne rezervacije, i create validator odbija današnji datum. Ostalo (rute, paging, sort, jedinstvena oznaka, create snimanje, get/update polja, soft delete) može ostati.

Provjera na seedu kad se ovo popravi:

- `GET /ProductReservations?onlyActive=true&paging.page=1&paging.pageSize=5` → `totalItems = 4`, uključujući `REZ-0004`
- create sa današnjim UTC datumom prolazi
- Tastatura, zaliha 10, aktivno 5: količina 5 prolazi, 6 vraća 409
- izmjena `REZ-0001` na količinu 6 prolazi
- izmjena istekle `REZ-0002` na količinu 6 vraća 409

---

## 1. Filter „Samo aktivne“

Fajl: `rs1_backend-2025-26/Market.Application/Modules/Catalog/ProductReservations/Queries/List/ListProductReservationQueryHandler.cs`

`REZ-0004` ima datum jednak današnjem UTC datumu i status Aktivna. Uslov `>` je izbacuje, pa filter vrati 3 umjesto 4.

Kod koji sada piše:

```csharp
if (request.OnlyActive == true)
    q = q.Where(x => !x.IsCancelled && x.ReservedUntilUtc.Date > todayUtc);
```

Kod koji treba da piše:

```csharp
if (request.OnlyActive == true)
    q = q.Where(x => !x.IsCancelled && x.ReservedUntilUtc.Date >= todayUtc);
```

Jedina izmjena je `>` u `>=`.

---

## 2. Zbir aktivnih rezervacija pri dodavanju

Fajl: `rs1_backend-2025-26/Market.Application/Modules/Catalog/ProductReservations/Commands/Create/CreateProductReservationCommandHandle.cs`

Isti propust: rezervacija koja važi danas ne ulazi u zbir. Poruka `"Poruka"` nije razumljiva, a frontend je prikazuje onakvu kakva stigne sa 409.

Kod koji sada piše:

```csharp
var activeSum = await context.ProductReservations
    .Where(x => x.ProductId == request.ProductId
    && !x.IsCancelled
    && x.ReservedUntilUtc.Date > todayUtc)
    .SumAsync(x => (int?)x.Quantity, cancellationToken) ?? 0;

if(activeSum + request.Quantity > product.StockQuantity)
{
    throw new MarketConflictException("Poruka");
}
```

Kod koji treba da piše:

```csharp
var activeSum = await context.ProductReservations
    .Where(x => x.ProductId == request.ProductId
    && !x.IsCancelled
    && x.ReservedUntilUtc.Date >= todayUtc)
    .SumAsync(x => (int?)x.Quantity, cancellationToken) ?? 0;

if(activeSum + request.Quantity > product.StockQuantity)
{
    throw new MarketConflictException("Zbir aktivnih rezervacija prelazi zalihu proizvoda.");
}
```

---

## 3. Zbir aktivnih rezervacija pri izmjeni

Fajl: `rs1_backend-2025-26/Market.Application/Modules/Catalog/ProductReservations/Commands/Update/UpdateProductReservationCommandHandler.cs`

Uslov `x.Id == request.Id` uzima samo trenutni red. Treba `x.Id != request.Id`: sve ostale aktivne rezervacije tog proizvoda, pa na njih nova količina. Datum opet mora biti `>=`. Provjera se i dalje preskače kad je `request.IsCancelled` true. To je već ispravno i ne dira se.

Na Tastaturi (zaliha 10, aktivno samo `REZ-0001` sa 5):

- izmjena `REZ-0001` na 6 treba proći (ostali zbir je 0)
- izmjena istekle `REZ-0002` na 6 treba vratiti 409 (5 + 6)

Kod koji sada piše:

```csharp
if(!request.IsCancelled)
{
    var activeSum = await _ctx.ProductReservations
        .Where(x => x.Id == request.Id
        && x.ProductId == request.ProductId
        && !x.IsCancelled
        && x.ReservedUntilUtc.Date > todayUtc)
        .SumAsync(x => (int?)x.Quantity ,ct) ?? 0;

    if(activeSum + request.Quantity > product.StockQuantity)
    {
        throw new MarketConflictException("poruka");
    }
}
```

Kod koji treba da piše:

```csharp
if(!request.IsCancelled)
{
    var activeSum = await _ctx.ProductReservations
        .Where(x => x.Id != request.Id
        && x.ProductId == request.ProductId
        && !x.IsCancelled
        && x.ReservedUntilUtc.Date >= todayUtc)
        .SumAsync(x => (int?)x.Quantity ,ct) ?? 0;

    if(activeSum + request.Quantity > product.StockQuantity)
    {
        throw new MarketConflictException("Zbir aktivnih rezervacija prelazi zalihu proizvoda.");
    }
}
```

U istom fajlu, ako proizvod ne postoji, poruka kaže `"Code not found"`. Provjera je 400, što treba, ali tekst treba da kaže da proizvod ne postoji.

Kod koji sada piše:

```csharp
new ValidationFailure(nameof(request.ProductId), "Code not found")
```

Kod koji treba da piše:

```csharp
new ValidationFailure(nameof(request.ProductId), "Proizvod ne postoji ili je obrisan.")
```

---

## 4. Datum pri kreiranju

Fajl: `rs1_backend-2025-26/Market.Application/Modules/Catalog/ProductReservations/Commands/Create/CreateProductReservationCommandValidator.cs`

`date.Date` je ponoć, a `DateTime.UtcNow` je trenutno vrijeme. Poslije ponoći UTC današnji datum uvijek padne. Poređenje ide na kalendarski dan: `DateTime.UtcNow.Date`. Pri izmjeni se ovo pravilo ne dodaje. Update validator je tu već dobar.

Kod koji sada piše:

```csharp
.Must(date => date.Date >= DateTime.UtcNow)
.WithMessage("Date cannot be older than todays date.");
```

Kod koji treba da piše:

```csharp
.Must(date => date.Date >= DateTime.UtcNow.Date)
.WithMessage("Datum važenja mora biti današnji ili budući UTC datum.");
```

---

## 5. Ime polja za cijenu na listi

Gotov HTML liste čita `row.productPrice`. DTO vraća `price`, pa će kolona Cijena biti prazna kad se lista spoji na API.

Fajl: `rs1_backend-2025-26/Market.Application/Modules/Catalog/ProductReservations/Queries/List/ListProductReservationQueryDto.cs`

Kod koji sada piše:

```csharp
public required decimal Price { get; init; }
```

Kod koji treba da piše:

```csharp
public required decimal ProductPrice { get; init; }
```

Fajl: `rs1_backend-2025-26/Market.Application/Modules/Catalog/ProductReservations/Queries/List/ListProductReservationQueryHandler.cs`

U `Select` i u mapiranju DTO-a isto ime.

Kod koji sada piše:

```csharp
Price = x.Product!.Price,
```

```csharp
Price = x.Price,
ReservationValue = ProductReservationRules.GetReservationValue(x.Price, x.Quantity),
```

Kod koji treba da piše:

```csharp
ProductPrice = x.Product!.Price,
```

```csharp
ProductPrice = x.ProductPrice,
ReservationValue = ProductReservationRules.GetReservationValue(x.ProductPrice, x.Quantity),
```

---

## Ime klase, ne utiče na bodove

Fajl: `rs1_backend-2025-26/Market.Application/Modules/Catalog/ProductReservations/Commands/Create/CreateProductReservationCommandHandle.cs`

Klasa se zove `CreateProductCategoryCommandHandler`, a implementira `CreateProductReservationCommand`. MediatR je ipak veže na rezervaciju, endpoint radi. Ako želiš čisto ime:

```csharp
public class CreateProductReservationCommandHandler(
    IAppDbContext context) : IRequestHandler<CreateProductReservationCommand, int>
```
