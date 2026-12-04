import { useMemo } from 'react';
import katex from 'katex';

interface MathFormulaProps {
  expression: string;
  display?: boolean;
  className?: string;
}

export function MathFormula({ expression, display = true, className = '' }: MathFormulaProps) {
  const html = useMemo(() => katex.renderToString(expression, {
    displayMode: display,
    throwOnError: false,
    strict: 'ignore',
    trust: false,
  }), [expression, display]);

  return <span className={`math-formula ${className}`} dangerouslySetInnerHTML={{ __html: html }} />;
}
