import { Component, inject, OnInit } from '@angular/core';
import {
  AbstractControl, FormArray, FormBuilder, FormGroup, ValidationErrors, Validators,
} from '@angular/forms';
import { Router } from '@angular/router';
import { ExamProductsApiService } from '../../../../../api-services/exam-products/exam-products-api.service';
import { ExamProductLookupItem } from '../../../../../api-services/exam-products/exam-products-api.models';
import { ProformasApiService } from '../../../../../api-services/proformas/proformas-api.service';
import { ToasterService } from '../../../../../core/services/toaster.service';
import { getErrorMessage } from '../../../../../core/interceptors/error-logging-interceptor.service';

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

function integerQuantityValidator(control: AbstractControl): ValidationErrors | null {
  const v = control.value;
  if (v === null || v === undefined || v === '') return { required: true };
  if (!Number.isInteger(Number(v))) return { integer: true };
  const n = Number(v);
  if (n < 1 || n > 1000) return { range: true };
  return null;
}

function duplicateProductsValidator(control: AbstractControl): ValidationErrors | null {
  const items = control.get('items') as FormArray | null;
  if (!items) return null;
  const ids = items.controls
    .map(c => c.get('productId')?.value)
    .filter((id): id is number => id != null && id !== '');
  if (ids.length !== new Set(ids).size) return { duplicateProducts: true };
  return null;
}

function noteRequiredWhenManyItems(control: AbstractControl): ValidationErrors | null {
  const items = control.get('items') as FormArray | null;
  const note = (control.get('note')?.value ?? '').toString().trim();
  if (items && items.length > 5 && !note) return { noteRequired: true };
  return null;
}

function atLeastOneItem(control: AbstractControl): ValidationErrors | null {
  const items = control.get('items') as FormArray | null;
  if (!items || items.length < 1) return { emptyItems: true };
  return null;
}

@Component({
  selector: 'app-proforma-add',
  standalone: false,
  templateUrl: './proforma-add.component.html',
  styleUrl: './proforma-add.component.scss',
})
export class ProformaAddComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly productsApi = inject(ExamProductsApiService);
  private readonly api = inject(ProformasApiService);
  private readonly router = inject(Router);
  private readonly toaster = inject(ToasterService);

  products: ExamProductLookupItem[] = [];
  isSaving = false;

  readonly form = this.fb.group(
    {
      number: ['', [prNumberValidator]],
      customerName: ['', [customerValidator]],
      note: ['', [noteMaxValidator]],
      items: this.fb.array<FormGroup>([]),
    },
    { validators: [atLeastOneItem, duplicateProductsValidator, noteRequiredWhenManyItems] },
  );

  constructor() {
    this.addItem();
  }

  ngOnInit(): void {
    this.productsApi.lookup().subscribe({
      next: (items) => (this.products = items),
      error: (err) => this.toaster.error(getErrorMessage(err)),
    });
  }

  get items(): FormArray<FormGroup> {
    return this.form.controls.items;
  }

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

  removeItem(index: number): void {
    this.items.removeAt(index);
    this.form.updateValueAndValidity();
  }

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

  cancel(): void {
    this.router.navigate(['/admin/proformas']);
  }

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
}
