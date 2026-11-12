# Modul 1 — backend greške

Kod ispod je samo bilješka. U projektu ništa nije mijenjano.

Pregled je rađen na trenutnom backendu rezervacija. Ostalo (rute, paging, sort, filter „Samo aktivne“, jedinstvena oznaka, snimanje pri create, get, `CreatedAtUtc`, soft delete, 400/404/409) odgovara zadatku.

---

## 1. Filter proizvoda

Fajl: `rs1_backend-2025-26/Market.Application/Modules/Catalog/ProductReservations/Queries/List/ListProductReservationQueryHandler.cs`

Uslov poredi `Id` rezervacije sa `productId`. Dropdown „Proizvod“ zato ne sužava listu po proizvodu, pa AND filter ne radi.

Kod koji sada piše:

```csharp
if (request.ProductId is > 0)
{
    q = q.Where(x => x.Id == request.ProductId);
}
```

Kod koji treba da piše:

```csharp
if (request.ProductId is > 0)
{
    q = q.Where(x => x.ProductId == request.ProductId);
}
```

---

## 2. Datum pri kreiranju

Fajl: `rs1_backend-2025-26/Market.Application/Modules/Catalog/ProductReservations/Commands/Create/CreateProductReservationCommandValidator.cs`

`date.Date` je ponoć, a `DateTime.UtcNow` nosi i sat. Poslije ponoći UTC današnji datum uvijek padne na 400. Poređenje ide na kalendarski dan: `DateTime.UtcNow.Date`. Današnji i budući datum prolaze, jučerašnji ne. Pri izmjeni se ovo pravilo ne dodaje.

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

## 3. Zbir zalihe kad se rezervacija otkazuje

Fajl: `rs1_backend-2025-26/Market.Application/Modules/Catalog/ProductReservations/Commands/Update/UpdateProductReservationCommandHandle.cs`

Zbir aktivnih rezervacija se računa i kad je `IsCancelled` true. Zadatak kaže da se provjera tada ne primjenjuje: otkazivanje prolazi i kad bi zbir inače prešao zalihu. Izuzimanje trenutnog `Id` i uslov `>= todayUtc` su već dobri i ostaju.

Kod koji sada piše:

```csharp
var activeSum = await _ctx.ProductReservations
    .Where(x => x.Id != request.Id
    && x.ProductId == request.ProductId
    && !x.IsCancelled
    && x.ReservedUntilUtc.Date >= todayUtc)
    .SumAsync(x => (int?)x.Quantity) ?? 0;

if (activeSum + request.Quantity > product.StockQuantity)
{
    throw new MarketConflictException("Sum of active reservations cannot be more than stock quantity.");
}
```

Kod koji treba da piše:

```csharp
if (!request.IsCancelled)
{
    var activeSum = await _ctx.ProductReservations
        .Where(x => x.Id != request.Id
        && x.ProductId == request.ProductId
        && !x.IsCancelled
        && x.ReservedUntilUtc.Date >= todayUtc)
        .SumAsync(x => (int?)x.Quantity) ?? 0;

    if (activeSum + request.Quantity > product.StockQuantity)
    {
        throw new MarketConflictException("Zbir aktivnih rezervacija prelazi zalihu proizvoda.");
    }
}
```

---

## 4. Ime polja za cijenu na listi

Gotov HTML liste čita `row.productPrice`. DTO vraća `price`, pa kolona Cijena ostaje prazna kad se lista spoji na API. Ime se mijenja na oba mjesta, inače projekat ne builda.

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
