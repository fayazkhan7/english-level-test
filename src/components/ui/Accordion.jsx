import { useState } from 'react';
import { ChevronDown } from 'lucide-react';

export function Accordion({ items, allowMultiple = false, defaultOpen = 0 }) {
  const [openIndexes, setOpenIndexes] = useState(() => new Set(defaultOpen === null ? [] : [defaultOpen]));

  const toggle = (index) => {
    setOpenIndexes((current) => {
      if (current.has(index)) {
        const next = new Set(current);
        next.delete(index);
        return next;
      }
      if (allowMultiple) {
        const next = new Set(current);
        next.add(index);
        return next;
      }
      return new Set([index]);
    });
  };

  return (
    <div className="accordion">
      {items.map((item, index) => {
        const isOpen = openIndexes.has(index);
        const buttonId = `accordion-trigger-${index}`;
        const panelId = `accordion-panel-${index}`;
        return (
          <div className={`accordion__item ${isOpen ? 'accordion__item--open' : ''}`.trim()} key={item.question}>
            <h3 className="accordion__heading">
              <button
                type="button"
                id={buttonId}
                className="accordion__trigger"
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => toggle(index)}
              >
                <span>{item.question}</span>
                <ChevronDown size={18} aria-hidden="true" className="accordion__chevron" />
              </button>
            </h3>
            <div
              id={panelId}
              role="region"
              aria-labelledby={buttonId}
              aria-hidden={!isOpen}
              className="accordion__panel"
            >
              <div className="accordion__panel-inner">
                <p>{item.answer}</p>
                {item.footer ? <div className="accordion__footer">{item.footer}</div> : null}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
