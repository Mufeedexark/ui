import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, effect, inject, input, output } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDividerModule } from '@angular/material/divider';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';

import { Product, ProductFormValue, toProductFormValue } from '../data-access/product.models';

@Component({
  selector: 'app-product-form-drawer',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatButtonModule,
    MatDividerModule,
    MatFormFieldModule,
    MatInputModule,
    MatSlideToggleModule
  ],
  templateUrl: './product-form-drawer.component.html',
  styleUrl: './product-form-drawer.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ProductFormDrawerComponent {
  private readonly formBuilder = inject(FormBuilder);

  readonly opened = input(false);
  readonly mode = input<'create' | 'edit'>('create');
  readonly product = input<Product | null>(null);
  readonly submitting = input(false);

  readonly save = output<ProductFormValue>();
  readonly cancel = output<void>();

  protected readonly form = this.formBuilder.nonNullable.group({
    productName: ['', [Validators.required, Validators.maxLength(200)]],
    productCode: ['', [Validators.required, Validators.maxLength(50)]],
    description: ['', [Validators.maxLength(1000)]],
    defaultCurrency: ['AED', [Validators.required, Validators.maxLength(3)]],
    isActive: [true]
  });

  constructor() {
    effect(() => {
      if (!this.opened()) {
        return;
      }

      this.form.reset(toProductFormValue(this.product()), { emitEvent: false });
      this.form.markAsPristine();
      this.form.markAsUntouched();
    });
  }

  protected submit() {
    if (this.form.invalid || this.submitting()) {
      this.form.markAllAsTouched();
      return;
    }

    this.save.emit(this.form.getRawValue());
  }
}
