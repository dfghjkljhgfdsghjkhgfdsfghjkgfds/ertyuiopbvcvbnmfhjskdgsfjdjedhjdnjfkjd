/**
 * IMAGE FIELD — ADS Wholesaler Admin
 * Drop-in form field wrapping MediaPicker for react-hook-form.
 */

import { Controller, type Control, type FieldPath, type FieldValues } from "react-hook-form";
import { MediaPicker } from "./MediaPicker";
import { AlertCircle } from "lucide-react";

type ImageFieldProps<T extends FieldValues> = {
  control: Control<T>;
  name: FieldPath<T>;
  label?: string | undefined;
  error?: string | undefined;
};

export function ImageField<T extends FieldValues>({
  control,
  name,
  label,
  error,
}: ImageFieldProps<T>) {
  return (
    <div className="flex flex-col gap-1.5">
      <Controller
        control={control}
        name={name}
        render={({ field }) => (
          <MediaPicker
            label={label}
            value={field.value as string | null}
            onChange={field.onChange}
          />
        )}
      />
      {error && (
        <p className="flex items-center gap-1 text-xs text-destructive">
          <AlertCircle className="size-3 shrink-0" />
          {error}
        </p>
      )}
    </div>
  );
}
