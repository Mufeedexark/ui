import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDividerModule } from '@angular/material/divider';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';

import { RoleOption } from '../../../core/auth/authorization.models';
import {
  SearchableSelectComponent,
  SearchableSelectOption
} from '../../../shared/ui/searchable-select/searchable-select.component';
import { RegisterAdminUserFormValue, createDefaultRegisterAdminUserFormValue } from '../data-access/user-admin.models';

@Component({
  selector: 'app-register-admin-user-drawer',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatButtonModule,
    MatDividerModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    SearchableSelectComponent
  ],
  templateUrl: './register-admin-user-drawer.component.html',
  styleUrl: './register-admin-user-drawer.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class RegisterAdminUserDrawerComponent {
  private readonly formBuilder = inject(FormBuilder);

  readonly opened = input(false);
  readonly submitting = input(false);
  readonly roleOptions = input<RoleOption[]>([]);

  readonly save = output<RegisterAdminUserFormValue>();
  readonly cancel = output<void>();
  protected readonly roleSelectOptions = computed<SearchableSelectOption[]>(() =>
    this.roleOptions().map((role) => ({
      value: role.id,
      label: role.name,
      hint: role.description || undefined
    }))
  );

  protected readonly form = this.formBuilder.nonNullable.group({
    firstName: ['', [Validators.required, Validators.maxLength(100)]],
    lastName: ['', [Validators.required, Validators.maxLength(100)]],
    userName: ['', [Validators.required, Validators.maxLength(50)]],
    email: ['', [Validators.required, Validators.email, Validators.maxLength(200)]],
    password: ['', [Validators.required, Validators.minLength(8), Validators.maxLength(100)]],
    confirmPassword: ['', [Validators.required, Validators.minLength(8), Validators.maxLength(100)]],
    roleId: [0, [Validators.required, Validators.min(1)]]
  });

  constructor() {
    effect(() => {
      if (!this.opened()) {
        return;
      }

      const defaultValue = createDefaultRegisterAdminUserFormValue();
      const firstRole = this.roleOptions()[0];
      this.form.reset(
        {
          ...defaultValue,
          roleId: firstRole?.id ?? defaultValue.roleId
        },
        { emitEvent: false }
      );
    });
  }

  protected submit() {
    if (this.form.invalid || this.submitting()) {
      this.form.markAllAsTouched();
      return;
    }

    const value = this.form.getRawValue();
    if (value.password !== value.confirmPassword) {
      this.form.controls.confirmPassword.setErrors({ mismatch: true });
      return;
    }

    this.save.emit(value);
  }
}
