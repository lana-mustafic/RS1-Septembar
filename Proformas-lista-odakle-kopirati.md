# Lista predračuna — dio po dio, odakle kopirati

Fajl koji puniš:

`rs1-frontend-2025-26/src/app/modules/admin/catalogs/proformas/proformas.component.ts`

HTML te liste već zove `rows`, `add()`, `isLoading` i `<mat-paginator>`. Zato **ne** kopiraš cijeli `ProductsComponent`. Proizvodi nasljeđuju `BaseListPagedComponent`, drže podatke u `items` i koriste `<app-fit-paginator-bar>`. Od njih uzimaš samo obrazac (inject, `ngOnInit`, `list()`, `navigate`). Imena metoda i polja ostaju ona koja kostur predračuna već ima.

---

## 1. Import `Component`, `inject`, `OnInit`

**Odakle:** `src/app/modules/admin/catalogs/products/products.component.ts`

Kopiraj prvu liniju:

```ts
import { Component, inject, OnInit } from '@angular/core';
```

**Šta promijeniti:** ništa. Kostur predračuna ima samo `import { Component } from '@angular/core';`. Tu liniju zamijeni ovom.

---

## 2. Import `PageEvent`

**Nemaš odakle.** Nijedan fajl u projektu ne importuje `PageEvent`.

Pišeš sam, jer `(page)` na `<mat-paginator>` šalje baš taj tip:

```ts
import { PageEvent } from '@angular/material/paginator';
```

Paginator u HTML-u predračuna već postoji (`proformas.component.html`, `<mat-paginator>`). Import je samo tip za `pageChanged`.

---

## 3. Import `Router`

**Odakle:** `products.component.ts`

```ts
import { Router } from '@angular/router';
```

**Šta promijeniti:** ništa.

Isti import ima i `product-categories-2.component.ts`. Dovoljan je jedan.

---

## 4. Import servisa

**Odakle obrazac:** `products.component.ts`

```ts
import { ProductsApiService } from '../../../../api-services/products/products-api.service';
```

**Šta promijeniti:** putanju i ime. Servis predračuna već postoji, ne praviš ga:

`src/app/api-services/proformas/proformas-api.service.ts` → metoda `list()`.

```ts
import { ProformasApiService } from '../../../../api-services/proformas/proformas-api.service';
```

---

## 5. Import modela

**Odakle obrazac:** `products.component.ts`

```ts
import {
  ListProductsRequest,
  ListProductsQueryDto
} from '../../../../api-services/products/products-api.models';
```

**Šta promijeniti:** imena i fajl. Modeli već postoje u `proformas-api.models.ts`:

- `ListProformasRequest` nasljeđuje `BasePagedQuery`, pa ima `paging.page` i `paging.pageSize`
- `ListProformasQueryDto` je jedan red tabele

```ts
import {
  ListProformasQueryDto,
  ListProformasRequest,
} from '../../../../api-services/proformas/proformas-api.models';
```

`ListProformasResponse` ne treba u komponenti. `list()` ga već vraća, a ti čitaš `res.items` i `res.totalItems`.

---

## 6. Import `ToasterService`

**Odakle:** `products.component.ts`

```ts
import { ToasterService } from '../../../../core/services/toaster.service';
```

**Šta promijeniti:** ništa.

Metoda koju zoveš je `error(message: string)` u `src/app/core/services/toaster.service.ts`.

---

## 7. Import `getErrorMessage`

**Nemaš komponentu odakle.** Nijedna komponenta ovo ne importuje.

Funkcija je već napisana ovdje:

`src/app/core/interceptors/error-logging-interceptor.service.ts`

```ts
export function getErrorMessage(error: HttpErrorResponse): string {
```

Import pišeš sam. Putanja od `proformas.component.ts` do tog fajla:

```ts
import { getErrorMessage } from '../../../../core/interceptors/error-logging-interceptor.service';
```

Najbliži poziv toasta na grešku liste je u `product-categories-2.component.ts`:

```ts
error: (error) => {
  this.toaster.error(error.message);
  this.stopLoading();
}
```

To **ne** kopiraš doslovno. `error.message` je Angularov tekst, a `getErrorMessage(err)` čita `error.error.message` koji backend vrati (400 / 409).

---

## 8. `@Component({ ... })`

**Odakle:** sam kostur, `proformas.component.ts`. Ostavi kako jeste:

```ts
@Component({
  selector: 'app-proformas',
  standalone: false,
  templateUrl: './proformas.component.html',
  styleUrl: './proformas.component.scss',
})
```

**Ne mijenjaj** selector, `templateUrl`, `styleUrl`, `standalone`. Iz proizvoda se ovdje ništa ne uzima.

---

## 9. `implements OnInit` — bez `extends`

**Odakle obrazac:** `products.component.ts`

```ts
export class ProductsComponent
  extends BaseListPagedComponent<ListProductsQueryDto, ListProductsRequest>
  implements OnInit {
```

**Šta promijeniti:** obriši cijeli `extends ...`. HTML predračuna ne zna za `items` ni za `request` iz bazne klase. Ostaje samo `OnInit`:

```ts
export class ProformasComponent implements OnInit {
```

Zato **ne** kopiraš import `BaseListPagedComponent`.

---

## 10. `inject` polja

**Odakle:** `products.component.ts`

```ts
private api = inject(ProductsApiService);
private router = inject(Router);
private toaster = inject(ToasterService);
private dialogHelper = inject(DialogHelperService);
```

**Šta promijeniti:**

- `ProductsApiService` → `ProformasApiService`
- `dialogHelper` ne kopiraš. Lista predračuna nema brisanje ni dijalog
- `readonly` može ostati, proizvodi ga nemaju, radi i sa njim i bez njega

```ts
private readonly api = inject(ProformasApiService);
private readonly router = inject(Router);
private readonly toaster = inject(ToasterService);
```

---

## 11. `displayedColumns`

**Odakle:** već stoji u kosturu `proformas.component.ts`. Ne diraj.

```ts
readonly displayedColumns = [
  'number', 'createdAtUtc', 'customerName', 'itemsCount', 'totalAmount', 'note',
];
```

Kolone proizvoda (`name`, `categoryName`, `price`…) ne kopiraš. HTML predračuna već ima `matColumnDef` za ovih šest imena.

---

## 12. `rows`

**Odakle prazan niz:** nema istog polja. Proizvodi pune `this.items` preko `handlePageResult`. Tvoj HTML ima `[dataSource]="rows"`, zato polje mora ostati `rows`.

U kosturu su DEMO redovi:

```ts
rows: any[] = [
  { id: 0, number: 'DEMO-0001', ... },
  { id: 0, number: 'DEMO-0002', ... },
];
```

**Šta promijeniti:** obriši DEMO objekte. Tip uzmi iz modela (korak 5):

```ts
rows: ListProformasQueryDto[] = [];
```

Prazan niz je u redu dok `load()` ne stigne. Tabela tada pokaže „Još nema snimljenih predračuna.“

---

## 13. `totalItems`, `pageSize`, `pageIndex`, `isLoading`

**Odakle `totalItems` i `isLoading`:** već su u kosturu.

```ts
totalItems = 0;
isLoading = false;
```

Ostavi ih. Proizvodi `isLoading` dobijaju iz `BaseComponent.startLoading()` / `stopLoading()`. Ti to nemaš, pa flag pališ ručno u `load()`.

**`pageSize` i `pageIndex` nemaš u kosturu.** Nema ih ni na proizvodima. Proizvodi drže stranicu u `this.request.paging`.

Pišeš sam, usklađeno sa HTML-om:

```ts
pageSize = 5;
pageIndex = 0;
```

- `5` jer `proformas.component.html` ima `[pageSizeOptions]="[5,10]"`
- `0` jer Material `pageIndex` kreće od nule

`PageRequest` u `src/app/core/models/paging/page-request.ts` inače kreće ovako:

```ts
constructor(page: number = 1, pageSize: number = 1000)
```

Ako u `load()` ne prepišeš `pageSize`, backend dobije **1000**, ne 5.

---

## 14. `ngOnInit`

**Odakle:** `products.component.ts`

```ts
ngOnInit(): void {
  this.initList();
}
```

`initList()` je u `base-list-component.ts` i samo zove `loadData()`. To kod predračuna ne postoji.

**Šta promijeniti:** umjesto `initList()` zovi svoj `load()`:

```ts
ngOnInit(): void {
  this.load();
}
```

---

## 15. `load()`

Kostur ima prazno `load(): void {}`. Popunjavaš ga.

### 15.1 Pravljenje requesta

**Odakle:** konstruktor u `products.component.ts`

```ts
this.request = new ListProductsRequest();
```

**Šta promijeniti:** ne držiš `request` na klasi. Praviš ga unutar `load()`, jer stranicu svaki put čitaš iz `pageIndex` / `pageSize`:

```ts
const request = new ListProformasRequest();
request.paging.page = this.pageIndex + 1;
request.paging.pageSize = this.pageSize;
```

`+ 1` nemaš napisan ni u jednoj komponenti. Proizvodi ga ne trebaju: njihov `paging.page` je već 1, 2, 3 (`goToPage` u `base-list-paged-component.ts`). Material `pageIndex` je 0, 1, 2. Backend `page` je 1, 2, 3. Zato prva stranica paginatora (`pageIndex = 0`) ide kao `page = 1`.

### 15.2 Poziv `list()` i `next`

**Odakle:** `loadPagedData` u `products.component.ts`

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

`handlePageResult` u `base-list-paged-component.ts` radi ovo:

```ts
this.items = result.items;
this.totalItems = result.totalItems;
```

**Šta promijeniti:**

- `startLoading()` / `stopLoading()` → `this.isLoading = true` / `false` (HTML gleda `isLoading`)
- `this.items` → `this.rows` (HTML gleda `rows`)
- `this.request` → lokalni `request`
- `handlePageResult` ne zoveš

```ts
this.isLoading = true;
this.api.list(request).subscribe({
  next: (res) => {
    this.rows = res.items;
    this.totalItems = res.totalItems;
    this.isLoading = false;
  },
```

`api.list` na predračunu već postoji i radi isto što i kod proizvoda: GET sa `buildHttpParams`.

### 15.3 `error`

**Odakle toast:** `product-categories-2.component.ts` (`this.toaster.error(...)`).

**Odakle tekst:** `getErrorMessage` iz koraka 7, ne `error.message` i ne `'Failed to load products'`.

```ts
  error: (err) => {
    this.isLoading = false;
    this.toaster.error(getErrorMessage(err));
  },
});
```

---

## 16. `pageChanged`

Kostur već ima praznu metodu:

```ts
pageChanged(event: any): void {}
```

**Nemaš gotov `PageEvent` handler.** Najbliža logika je u `base-list-paged-component.ts`, ali ona dira `request.paging`, ne `pageIndex`:

```ts
changePageSize(size: number) {
  this.paging.pageSize = size;
  this.paging.page = 1;
  this.loadPagedData();
}

goToPage(page: number): void {
  if (page < 1 || (this.totalPages && page > this.totalPages)) return;
  this.paging.page = page;
  this.loadPagedData();
}
```

To ne lijepiš. Tvoj paginator je `<mat-paginator>`, pa event već nosi i stranicu i veličinu:

```ts
pageChanged(event: PageEvent): void {
  this.pageIndex = event.pageIndex;
  this.pageSize = event.pageSize;
  this.load();
}
```

`event: any` iz kostura zamijeni sa `PageEvent`.

Metoda se ne poziva sama. U `proformas.component.html` prazni paginator:

```html
<mat-paginator [pageSizeOptions]="[5,10]"></mat-paginator>
```

zamijeni sa:

```html
<mat-paginator
  [length]="totalItems"
  [pageIndex]="pageIndex"
  [pageSize]="pageSize"
  [pageSizeOptions]="[5, 10]"
  (page)="pageChanged($event)">
</mat-paginator>
```

`[pageSizeOptions]="[5,10]"` je već u tom fajlu. Ostala četiri bindinga su ono što TODO u HTML-u traži (`length`, `pageIndex`, `pageSize`, `(page)`). `<app-fit-paginator-bar>` sa proizvoda ovdje ne ide.

---

## 17. `add()`

**Odakle:** `onCreate` u `products.component.ts`

```ts
onCreate(): void {
  this.router.navigate(['/admin/products/add']);
}
```

**Šta promijeniti:**

- ime metode ostaje `add`. Dugme u HTML-u je `(click)="add()"`. Ako preimenuješ u `onCreate`, dugme se ne veže
- putanja: `products` → `proformas`

```ts
add(): void {
  this.router.navigate(['/admin/proformas/add']);
}
```

Ruta već postoji u `admin-routing-module.ts`:

```ts
{ path: 'proformas/add', component: ProformaAddComponent },
```

Parent je `path: 'admin'` u `app-routing-module.ts`, zato je puna putanja `/admin/proformas/add`.

---

## Redom u fajlu

1. Zamijeni import `Component` i dodaj ostale importe (koraci 1–7).
2. Na klasu dodaj `implements OnInit`. `extends` ne dodaješ.
3. Ubaci tri `inject` polja.
4. `displayedColumns` ostavi.
5. DEMO `rows` zamijeni praznim `ListProformasQueryDto[]`.
6. Dodaj `pageSize = 5` i `pageIndex = 0`. `totalItems` i `isLoading` ostavi.
7. Upiši `ngOnInit`, `load`, `pageChanged`, `add`.
8. U HTML-u poveži `<mat-paginator>`.
