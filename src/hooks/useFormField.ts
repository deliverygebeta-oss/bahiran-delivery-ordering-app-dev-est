import { useState } from "react";

export function useFormField(initialValue = "", validator?: (value: string) => string | null) {
  const [value, setValue] = useState(initialValue);
  const [touched, setTouched] = useState(false);
  const error = touched && validator ? validator(value) : null;

  return {
    value,
    setValue,
    error,
    onBlur: () => setTouched(true),
    touch: () => setTouched(true),
    reset: () => {
      setValue(initialValue);
      setTouched(false);
    }
  };
}
