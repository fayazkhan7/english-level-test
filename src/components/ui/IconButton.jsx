import { forwardRef } from 'react';
import { cn } from '../../utils/cn.js';

export const IconButton = forwardRef(function IconButton(
  { label, className, children, type = 'button', ...rest },
  ref,
) {
  return (
    <button ref={ref} type={type} className={cn('icon-button', className)} aria-label={label} {...rest}>
      {children}
    </button>
  );
});
