"use client";

import { useState } from "react";

export function CopyField({
  label,
  value,
  hint,
  secret = false,
}: {
  label: string;
  value: string;
  hint?: string;
  secret?: boolean;
}) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className={`copy-field${secret ? " copy-field--secret" : ""}`}>
      <label>
        <span className="copy-field__label">{label}</span>
        <input
          className="copy-field__input"
          value={value}
          readOnly
          onFocus={(event) => event.currentTarget.select()}
          spellCheck={false}
        />
      </label>
      <button type="button" className="button button--small" onClick={copy}>
        {copied ? "Copied" : "Copy"}
      </button>
      {hint ? <p className="field-hint">{hint}</p> : null}
    </div>
  );
}
