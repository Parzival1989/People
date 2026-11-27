import { useId } from "react";
import { signed } from "../format";

/** Five-step rating from -2 to +2, built as a radio group so it works with keyboard and screen readers. */
export function RatingGroup({ legend, labels, value, onChange }: {
  legend: string;
  labels: string[];
  value: number;
  onChange: (v: number) => void;
}) {
  const name = useId();
  return (
    <fieldset className="rating">
      <legend className="field__label">
        {legend} <span className="rating__word">{labels[value + 2]}</span>
      </legend>
      <div className="rating__steps">
        {[-2, -1, 0, 1, 2].map((v) => (
          <label key={v} className={`rating__step${value === v ? " rating__step--on" : ""} rating__step--${v}`}>
            <input type="radio" name={name} value={v} checked={value === v} onChange={() => onChange(v)} />
            <span>{signed(v)}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
