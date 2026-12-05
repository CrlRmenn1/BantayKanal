type Common = {
  label: string;
  name: string;
  errors?: string[];
  hint?: string;
};

const inputClass =
  "mt-1 block w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-base text-gray-900 shadow-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30 disabled:bg-gray-100";

function Wrapper({ label, name, errors, hint, children }: Common & { children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={name} className="block text-sm font-medium text-gray-800">
        {label}
      </label>
      {children}
      {hint && !errors?.length && <p className="mt-1 text-xs text-gray-500">{hint}</p>}
      {errors?.map((e) => (
        <p key={e} className="mt-1 text-xs font-medium text-red-600">
          {e}
        </p>
      ))}
    </div>
  );
}

export function TextField(props: Common & React.InputHTMLAttributes<HTMLInputElement>) {
  const { label, name, errors, hint, ...rest } = props;
  return (
    <Wrapper label={label} name={name} errors={errors} hint={hint}>
      <input id={name} name={name} className={inputClass} aria-invalid={!!errors?.length} {...rest} />
    </Wrapper>
  );
}

export function TextArea(props: Common & React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const { label, name, errors, hint, ...rest } = props;
  return (
    <Wrapper label={label} name={name} errors={errors} hint={hint}>
      <textarea id={name} name={name} className={inputClass} rows={3} aria-invalid={!!errors?.length} {...rest} />
    </Wrapper>
  );
}

export function SelectField(
  props: Common & React.SelectHTMLAttributes<HTMLSelectElement> & { options: { value: string; label: string }[]; placeholder?: string },
) {
  const { label, name, errors, hint, options, placeholder, ...rest } = props;
  return (
    <Wrapper label={label} name={name} errors={errors} hint={hint}>
      <select id={name} name={name} className={inputClass} aria-invalid={!!errors?.length} {...rest}>
        {placeholder && <option value="">{placeholder}</option>}
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </Wrapper>
  );
}
