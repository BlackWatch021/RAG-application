// A label, an input and (if any) its error message, spaced the same way everywhere.
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Props = React.ComponentProps<typeof Input> & {
  label: string;
  error?: string;
  hint?: string;
};

export function FormField({ label, error, hint, id, ...inputProps }: Props) {
  const fieldId = id ?? inputProps.name;
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={fieldId} className="text-muted-foreground font-normal">
        {label}
      </Label>
      <Input id={fieldId} aria-invalid={error ? true : undefined} className="h-10" {...inputProps} />
      {error ? (
        <p className="text-destructive text-xs">{error}</p>
      ) : hint ? (
        <p className="text-muted-foreground text-xs">{hint}</p>
      ) : null}
    </div>
  );
}
