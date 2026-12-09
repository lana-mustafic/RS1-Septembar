# Frontend predračuna — šta kopirati iz projekta

Za svaki dio koji ti pišeš: ima li gotov uzorak, koji fajl otvoriš, šta zalijepiš i šta **moraš** promijeniti.

Gotov predračun ne postoji. Kopiraš komad iz proizvoda, narudžbe ili korpe. `product-reservations` je drugi prazan kostur — odatle nema šta uzeti.

Na ispitu drži otvorena ova četiri fajla pored predračuna:

| Drži otvoreno | Zašto |
|---|---|
| `src/app/api-services/orders/orders-api.service.ts` | `create()` |
| `src/app/modules/admin/catalogs/products/products.component.ts` | učitavanje liste i dugme Novi |
| `src/app/modules/admin/orders/order-edit/order-edit.component.ts` | `FormArray`, cijena, `isSaving` |
| `src/app/modules/public/cart-page/cart-page.component.ts` | POST stavki bez cijene |

Putanje su od `rs1-frontend-2025-26/`.

---

## Šta nikad ne kopiraš

- `BaseListPagedComponent` i `<app-fit-paginator-bar>`. Proizvodi nasljeđuju bazu. Predračun je obična klasa, paginator je već `<mat-paginator>`.
- `order-edit` → `loadProducts`. To zove `ProductsApiService.list` sa `pageSize: 1000`. Ispit traži `ExamProductsApiService.lookup()`.
- Popust 5% u `calculateItemTotals`. Predračun nema popust.
- Dijalog u `removeItem` narudžbe. Skidanje reda iz forme nema modal.
- `quantity: [item?.quantity || 1, ...]`. Jedinica kao početna količina je pretpostavka. Kod tebe količina kreće od `null`, inače prazan red pokaže iznos.
- `unitPrice`, `subtotal`, `total` kao kontrole. Cijenu ne šalješ.
- `cart-page` navigaciju na `/client/orders/:id` i `cart.clear()`. Ti se vraćaš na `/admin/proformas` i ništa ne brišeš iz korpe.
- `ProductFormService.getErrorMessage`. To čita grešku **forme**. Za toast sa servera koristiš `getErrorMessage` iz interceptora. Ime je isto, funkcija nije.
- Edit, delete, filter, `GetById`. Predračun to nema.

`PageRequest` u `page-request.ts` ima podrazumijevano `pageSize = 1000`. `new ListProformasRequest()` zato krene sa 1000. U `load()` obavezno stavi `pageSize = 5`.

---

## 1. `create()` u API servisu

**Ima uzorak.** Skoro isti red.

Otvori `src/app/api-services/orders/orders-api.service.ts`, metoda `create` (isti red je i u `products-api.service.ts`):

```ts
create(payload: CreateOrderCommand): Observable<number> {
  return this.http.post<number>(this.baseUrl, payload);
}
```

Zalijepi umjesto TODO-a u `src/app/api-services/proformas/proformas-api.service.ts`.

Promijeni samo tip:

| U narudžbi | Kod tebe |
|---|---|
| `CreateOrderCommand` | `CreateProformaRequest` |

U import dodaj `CreateProformaRequest` iz `./proformas-api.models`. `Observable` je već uvezen. `list()` ne diraš. Ne kopiraj `getById`, `update`, `changeStatus`.

Toast u servis ne ide.

---

## 2. Kolone liste

**Uzorak ne treba.** HTML predračuna već ima sve kolone, format datuma `dd.MM.yyyy`, iznos `number:'1.2-2'` i napomenu `row.note || '-'`.

Ne otvaraj `products.component.html`. Tamo su akcija Uredi/Obriši i druge kolone. Te kolone ne dodaješ.

---

## 3. Paginator u HTML-u

**Spojenog `<mat-paginator>` nema nigdje u projektu.**

I predračun i rezervacije imaju samo:

```html
<mat-paginator [pageSizeOptions]="[5,10]"></mat-paginator>
```

`[pageSizeOptions]` je već tačno (5 i 10). Na taj tag dopišeš atribute. Ne lijepiš `<app-fit-paginator-bar>` iz proizvoda.

U `proformas.component.html` zamijeni tag sa:

```html
<mat-paginator
  [length]="totalItems"
  [pageIndex]="pageIndex"
  [pageSize]="pageSize"
  [pageSizeOptions]="[5, 10]"
  (page)="pageChanged($event)">
</mat-paginator>
```

`pageIndex` i `pageSize` moraju postojati na klasi, inače `ng serve` javi `TS2339`. To su polja iz sljedećeg dijela, ne iz HTML uzorka.

---

## 4. Učitavanje liste

**Ima uzorak za `subscribe`, nema uzorak za cijelu klasu.**

Otvori `products.component.ts`, metoda `loadPagedData`:

```ts
protected loadPagedData(): void {
  this.startLoading();

  this.api.list(this.request).subscribe({
    next: (response) => {
      this.handlePageResult(response);
      this.stopLoading();
    },
    error: (err) => {
      this.stopLoading('Failed to load products');
      console.error('Load products error:', err);
    }
  });
}
```

To je oblik: pozovi `list`, iz odgovora uzmi stranicu, na grešku ugasi loading.

Ne nasljeđuj `BaseListPagedComponent`. U predračunu nema `startLoading`, `handlePageResult` ni `this.request`. Imena su `load`, `rows`, `isLoading`.

`handlePageResult` u `base-list-paged-component.ts` radi ovo:

```ts
this.items = result.items;
this.totalItems = result.totalItems;
```

Kod tebe `items` se zove `rows`.

U `proformas.component.ts` cijela klasa poslije izmjene:

```ts
import { Component, inject, OnInit } from '@angular/core';
import { PageEvent } from '@angular/material/paginator';
import { Router } from '@angular/router';
import { ProformasApiService } from '../../../../api-services/proformas/proformas-api.service';
import {
  ListProformasQueryDto,
  ListProformasRequest,
} from '../../../../api-services/proformas/proformas-api.models';
import { ToasterService } from '../../../../core/services/toaster.service';
import { getErrorMessage } from '../../../../core/interceptors/error-logging-interceptor.service';

@Component({
  selector: 'app-proformas',
  standalone: false,
  templateUrl: './proformas.component.html',
  styleUrl: './proformas.component.scss',
})
export class ProformasComponent implements OnInit {
  private readonly api = inject(ProformasApiService);
  private readonly router = inject(Router);
  private readonly toaster = inject(ToasterService);

  readonly displayedColumns = [
    'number', 'createdAtUtc', 'customerName', 'itemsCount', 'totalAmount', 'note',
  ];

  rows: ListProformasQueryDto[] = [];
  totalItems = 0;
  pageSize = 5;
  pageIndex = 0;
  isLoading = false;

  ngOnInit(): void {
    this.load();
  }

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

  pageChanged(event: PageEvent): void {
    this.pageIndex = event.pageIndex;
    this.pageSize = event.pageSize;
    this.load();
  }

  add(): void {
    this.router.navigate(['/admin/proformas/add']);
  }
}
```

DEMO redove brišeš. `rows` počinje prazan. Prazan odgovor nije toast.

### Broj stranice — ovdje je zamka

`base-list-paged-component.ts` broji stranicu od **1**:

```ts
goToPage(page: number): void {
  this.paging.page = page;
  this.loadPagedData();
}
```

`<mat-paginator>` broji od **0**. Zato ne lijepiš `event.pageIndex` direktno u `paging.page`.

| Baza proizvoda | Predračun |
|---|---|
| `this.paging.page = page` (1, 2, 3…) | `request.paging.page = this.pageIndex + 1` |
| `changePageSize` vrati `page` na 1 | `pageChanged` upiše `event.pageIndex` i `event.pageSize`, pa `load()` |

`PageEvent` importuješ iz `@angular/material/paginator`.

---

## 5. Dugme Novi predračun

**Ima uzorak.** Jedna linija.

`products.component.ts`:

```ts
onCreate(): void {
  this.router.navigate(['/admin/products/add']);
}
```

U kosturu metoda već postoji i zove se `add()`, ne `onCreate`. Samo upiši rutu:

```ts
add(): void {
  this.router.navigate(['/admin/proformas/add']);
}
```

`Router` uvezi i `inject(Router)`. Ne kopiraj `onEdit` ni `onDelete`.

---

## 6. Forma — zaglavlje

**Uzorak je samo oblik `fb.group`.** Pravila `PR-`, 5–20 i „napomena kad ima više od 5 stavki“ ne postoje nigdje.

`product-form.service.ts` → `createProductForm` pokazuje kako se slažu `Validators.required` i `Validators.maxLength`. To je oblik, ne tvoja pravila. Ne kopiraj minLength 3, cijenu ni kategoriju.

Kostur već ima polja `number`, `customerName`, `note`, `items`. Na grupu dodaš validatore. Funkcije pišeš ti, iznad klase. Gotov tekst je u `Frontend-predracun-objasnjenje.md`, dijelovi 6, 7, 8 i 9.

Grupa:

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

`{ validators: [...] }` na cijelu formu order-edit **nema**. To je dodatak za duplikat, praznu listu i napomenu. Jedan red ne vidi ostale redove, zato duplikat ne može biti validator jednog inputa.

Jedinstvenost broja predračuna nema frontend uzorak i ne praviš je. 409 stigne sa servera u toast.

---

## 7. Stavka — FormArray

**Ima uzorak.** Otvori `order-edit.component.ts`, `createItemFormGroup` i `addItem`.

Izvor:

```ts
private createItemFormGroup(item?: any): FormGroup {
  const group = this.fb.group({
    id: [item?.id || 0],
    productId: [item?.product?.productId || null, Validators.required],
    quantity: [item?.quantity || 1, [Validators.required, Validators.min(1)]],
    unitPrice: [{ value: item?.unitPrice || 0, disabled: true }],
    subtotal: [{ value: item?.subtotal || 0, disabled: true }],
    total: [{ value: item?.total || 0, disabled: true }]
  });

  group.get('productId')?.valueChanges.subscribe(() => this.calculateItemTotals(group));
  group.get('quantity')?.valueChanges.subscribe(() => this.calculateItemTotals(group));

  return group;
}

addItem(): void {
  this.items.push(this.createItemFormGroup());
}
```

Ostavi: `fb.group`, `productId` sa `Validators.required`, `items.push`, `valueChanges`.

Baci: `id`, `unitPrice`, `subtotal`, `total`, početnu količinu `1`, `Validators.min(1)` kao jedino pravilo (tebi treba cijeli broj 1–1000).

`valueChanges` u narudžbi samo preračuna iznos. **Ne briše količinu.** Reset pišeš ti. `previousId` nema uzorak.

U `proforma-add.component.ts` metoda `addItem` poslije izmjene:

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

`if (id !== previousId)` je rečenica ispita „ponovni izbor istog Id-a ne resetuje unos“. Bez te provjere `valueChanges` zna obrisati količinu i kad se isti proizvod javi opet.

`updateValueAndValidity()` je revalidacija napomene i duplikata. U narudžbi toga nema.

Getter `items` u kosturu već postoji. Ne kopiraj getter iz order-edit ako se razlikuje — tvoj već vraća `this.form.controls.items`.

---

## 8. Uklanjanje reda

**Uzorak je samo `removeAt`.**

`order-edit` `removeItem` otvara warning dijalog ako brišeš zadnji red. To **ne** lijepiš. Ispit: uklanjanje reda iz forme ne traži modal.

```ts
removeItem(index: number): void {
  this.items.removeAt(index);
  this.form.updateValueAndValidity();
}
```

Drugi red je tvoj dodatak, da se napomena i duplikat opet provjere.

---

## 9. Lookup proizvoda

**Metod `lookup()` već postoji. Poziv sa liste nema uzorak koji smiješ kopirati.**

Otvori `src/app/api-services/exam-products/exam-products-api.service.ts`. Metoda je gotova:

```ts
lookup(): Observable<ExamProductLookupItem[]> {
  return this.http.get<ExamProductLookupItem[]>(`${this.baseUrl}/lookup`);
}
```

Ne pišeš novi HTTP poziv. Samo je pozoveš.

`order-edit` → `loadProducts` izgleda slično, ali je pogrešan izvor:

```ts
this.productsApi.list({ paging: { page: 1, pageSize: 1000 } }).subscribe({
  next: (response) => {
    this.availableProducts = response.items;
  },
  ...
});
```

Razlika:

| Narudžba | Predračun |
|---|---|
| `ProductsApiService.list` | `ExamProductsApiService.lookup` |
| odgovor je stranica, uzmeš `.items` | odgovor je već niz |
| polje `availableProducts` | polje `products` (HTML već čita `products`) |

```ts
ngOnInit(): void {
  this.productsApi.lookup().subscribe({
    next: (items) => (this.products = items),
    error: (err) => this.toaster.error(getErrorMessage(err)),
  });
}
```

Import: `ExamProductsApiService` i `ExamProductLookupItem` iz `api-services/exam-products/`.

`stockQuantity` lookup vrati. Ne prikazuješ je i ne šalješ je. Predračun ne dira zalihu.

---

## 10. Cijena i iznos na ekranu

**Ima uzorak za formulu, nema uzorak za metode koje kostur već ima.**

U `calculateItemTotals` narudžbe uzmi samo ovo:

```ts
const product = this.availableProducts.find(p => p.id === productId);
const unitPrice = product.price;
const subtotal = unitPrice * quantity;
```

i `roundMoney`:

```ts
private roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}
```

Ne kopiraj `discountPercent = 0.05` ni `patchValue` u kontrole. Predračun cijenu ne drži u formi. HTML već zove `productFor(i)`, `lineAmountFor(i)` i `totalAmount()`. Te tri metode u kosturu vraćaju `undefined` / `null`. Ti im daš tijelo.

`find` preimenuj: `availableProducts` → `products`.

Nepotpun red vraća `null`. HTML već crta `-` kad je `null`. Ne stavljaj količinu 1 da bi iznos izašao.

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

`getOrderTotal` u narudžbi sabere i nepotpune redove kao 0. Kod tebe, ako je ijedan red nepotpun, ukupno je `null` (crta `-`). To je razlika od uzorka.

`Math.round(x * 100) / 100` je samo prikaz. Backend i dalje računa sam.

---

## 11. `mat-error` na proizvodu i količini

**Ima uzorak.** Otvori `order-edit.component.html`, unutar `formArrayName="items"`.

Izvor:

```html
<mat-error *ngIf="itemGroup.get('productId')?.invalid">
  Proizvod je obavezan
</mat-error>
```

i za količinu:

```html
<mat-error *ngIf="itemGroup.get('quantity')?.invalid">
  Minimalno 1
</mat-error>
```

Kostur predračuna koristi `@for`, ne `*ngFor`. Promjenljiva se zove `item`, ne `itemGroup`.

U `proforma-add.component.html`, unutar postojećeg `mat-form-field` za proizvod i za količinu, dodaj:

```html
<mat-error *ngIf="item.get('productId')?.invalid && item.get('productId')?.touched">
  Proizvod je obavezan.
</mat-error>
```

```html
<mat-error *ngIf="item.get('quantity')?.invalid && item.get('quantity')?.touched">
  Količina mora biti cijeli broj od 1 do 1000.
</mat-error>
```

Poruku „Minimalno 1“ nemoj ostaviti. Ispit traži cijeli broj od 1 do 1000.

Isti `*ngIf` oblik, ako hoćeš i na zaglavlje, vidi `login.component.html` (`form.get('email')?.hasError('required')`) ili `product-category-upsert.component.html`. Stavi `form.controls.number` i `form.controls.customerName`. To je isti mehanizam, drugi tekst.

---

## 12. Greška cijele forme (duplikat, napomena, prazna lista)

**Uzorak ne postoji.**

`login.component.html` ima `mat-error` uz jedan input. Duplikat nije greška jednog inputa.

Klasa `.form-error` već postoji u `proforma-add.component.scss`. Na HTML TODO ispod `formArray` zalijepiš tri bloka. Tekst je isti kao poruke sa backenda:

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

Imena `emptyItems`, `duplicateProducts`, `noteRequired` moraju biti ista kao ključevi koje validatori vrate.

---

## 13. Dugme Sačuvaj ugašeno

**Ima uzorak.** Najbliži flag je narudžba, jer se i tamo zove `isSaving`.

`order-edit.component.html`:

```html
<button
  ...
  [disabled]="form.invalid || isSaving || isLoading"
>
```

`products-add.component.html` je kraće, ali flag se zove `isLoading`:

```html
[disabled]="form.invalid || isLoading"
```

Na postojeće dugme `Sačuvaj predračun` dodaj:

```html
[disabled]="form.invalid || isSaving"
```

`isLoading` nemoj dodavati. U add komponenti predračuna taj flag ne postoji. `isSaving` već postoji i kreće kao `false`.

Isti uslov je i u `onSubmit` narudžbe:

```ts
if (this.form.invalid || this.isSaving) {
  this.form.markAllAsTouched();
  return;
}
```

To kopiraj u `save()`. Ostatak `onSubmit` (dijalog „nema stavki, otkaži narudžbu“) ne kopiraj. Prazna lista kod tebe samo drži formu neispravnom.

`markAllAsTouched` na stavkama dodaj i ti, jer `markAllAsTouched` na grupi ne označi uvijek svaki red `FormArray` onako kako `mat-error` očekuje:

```ts
this.items.controls.forEach(c => c.markAllAsTouched());
```

To u narudžbi nema.

---

## 14. POST, toast, nazad na listu

**Ima dva uzorka. Uzmeš po komad iz svakog.**

### Šta uzeti iz korpe

`cart-page.component.ts`, metoda `checkout`. Ovo je jedino mjesto koje šalje stavke **bez cijene**:

```ts
items: this.cart.items().map(item => ({
  productId: item.productId,
  quantity: item.quantity
}))
```

i tok:

```ts
this.checkingOut = true;
this.ordersApi.create(payload).subscribe({
  next: (orderId) => {
    this.toaster.success('Narudžba uspješno kreirana', 2000);
    this.checkingOut = false;
    this.router.navigate(['/client/orders', orderId]);
  },
  error: (err) => {
    this.checkingOut = false;
    const message = err.error?.message || err.message || 'Greška pri kreiranju narudžbe';
    this.toaster.error(message);
  }
});
```

Promjene:

| Korpa | Predračun |
|---|---|
| `checkingOut` | `isSaving` |
| `ordersApi.create` | `this.api.create` (`ProformasApiService`) |
| samo `note` + `items` | `number`, `customerName`, `note`, `items` |
| `cart.items()` | `v.items` iz `this.form.getRawValue()` |
| navigacija na detalj narudžbe | `this.router.navigate(['/admin/proformas'])` |
| `cart.clear()` | ne postoji, ne pišeš |
| ručno `err.error?.message` | `getErrorMessage(err)` |

Provjera logina i „korpa je prazna“ ne idu ovdje.

### Šta uzeti iz dodavanja proizvoda

`products-add.component.ts` → `save` i `onCancel` su kraći create **bez stavki**:

```ts
if (this.form.invalid || this.isLoading) {
  return;
}
this.api.create(command).subscribe({
  next: () => {
    this.toaster.success('Product created successfully');
    this.router.navigate(['/admin/products']);
  },
  ...
});
```

Odustani je isto, samo druga ruta. U kosturu metoda se zove `cancel()`:

```ts
cancel(): void {
  this.router.navigate(['/admin/proformas']);
}
```

Ne kopiraj `CreateProductCommand` ni kategorije. Greška u products-add zove `stopLoading('Failed to create product')` i ne čita 409 poruku. Zato toast greške uzmi preko interceptora, ne odatle.

### Toast helper

Otvori `src/app/core/interceptors/error-logging-interceptor.service.ts`, funkcija `getErrorMessage`. Već čita `error.error.message`, pa `errors` sa 400, pa status. Nijedna komponenta je još ne zove. Ti je uvezeš:

```ts
import { getErrorMessage } from '../../../../../core/interceptors/error-logging-interceptor.service';
```

Iz `proforma-add.component.ts` do `src/app` ima pet koraka (`proforma-add` → `proformas` → `catalogs` → `admin` → `modules` → `app`), zato import ima `../../../../../core/...`. Lista (`proformas.component.ts`) je jedan folder pliće, zato tamo ide `../../../../core/...`.

`ToasterService` uvezi iz `core/services/toaster.service`, isto kao korpa i narudžba. Poziv je `this.toaster.success('...')` i `this.toaster.error('...')`.

Na grešci **ne** zoveš `navigate` i **ne** resetuješ formu. `isSaving = false` vrati dugme. To je „ostani, sačuvaj unose, pokušaj opet“.

`save()` poslije izmjene:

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

`getRawValue()` uzmi iz `performUpdate` u order-edit. `form.value` zna izostaviti disabled polja. Kod tebe cijena i nije kontrola, ali `getRawValue` je ipak onaj poziv koji narudžba koristi prije slanja.

U `items` idu samo `productId` i `quantity`. To je kopija `map` iz korpe.

---

## 15. Validatori koje nemaš odakle kopirati

Ove četiri funkcije ne postoje u projektu. `Validators.required` / `maxLength` / `min` / `max` iz `product-form.service.ts` pokažu samo kako se validator stavi u niz. Pravila pišeš ručno.

Stavi ih na vrh `proforma-add.component.ts`, prije `@Component`.

| Funkcija | Šta gleda | Gotov `Validators.*`? |
|---|---|---|
| `prNumberValidator` | Trim, dužina 5–20, počinje sa `PR-` (case-sensitive) | ne |
| `customerValidator` | Trim, obavezan, max 200 | djelimično `required` + `maxLength`, ali bez Trim |
| `noteMaxValidator` | Trim, max 500, prazno je dozvoljeno | djelimično `maxLength(500)` na opisu proizvoda |
| `integerQuantityValidator` | obavezna, cijeli broj 1–1000 | ne. `Validators.min(1)` pušta `1.5` |
| `atLeastOneItem` | `items.length < 1` | ne |
| `duplicateProductsValidator` | isti `productId` u dva reda, bez spajanja količina | ne |
| `noteRequiredWhenManyItems` | više od 5 stavki i napomena prazna poslije Trim | ne |

Tijela su u `Frontend-predracun-objasnjenje.md`. `Validators` uvezi iz `@angular/forms` zajedno sa `AbstractControl`, `FormArray`, `ValidationErrors`. Kostur trenutno uvozi samo `FormArray`, `FormBuilder`, `FormGroup`.

---

## Redom, da ne lutaš

1. `orders-api.service.ts` → `create` zalijepi u `proformas-api.service.ts`, promijeni tip.
2. `proformas.component.ts` zamijeni po dijelu 4. DEMO obriši. `pageSize = 5`.
3. Na `<mat-paginator>` dopiši četiri bindinga. Kolone ne diraš.
4. `order-edit.component.ts` → iz `createItemFormGroup` uzmi `productId` + `valueChanges`. Količina `null`. Bez popusta, bez dijaloga.
5. `exam-products-api.service.ts` → pozovi `lookup()` u `ngOnInit`. Ne kopiraj `loadProducts`.
6. Formulu `price * quantity` i `roundMoney` prepiši u `lineAmountFor` / `totalAmount`.
7. `mat-error` iz `order-edit.component.html`. `itemGroup` preimenuj u `item`.
8. Tri `.form-error` bloka nemaš odakle — prepiši iz dijela 12.
9. `[disabled]="form.invalid || isSaving"` sa dugmeta narudžbe.
10. `map` stavki iz korpe + `navigate` na listu iz products-add + `getErrorMessage` iz interceptora.
