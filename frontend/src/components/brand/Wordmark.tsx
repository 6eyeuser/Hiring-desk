import { AsteriskMark } from './AsteriskMark';
import './Wordmark.css';

/** The `hiringdesk.` lockup: ink tile with an asterisk, then the wordmark text. */
export function Wordmark({ text = 'hiringdesk.' }: { text?: string }) {
  return (
    <span className="wordmark">
      <span className="wordmark__tile" aria-hidden="true">
        <AsteriskMark size="62%" />
      </span>
      <span className="wordmark__text">{text}</span>
    </span>
  );
}
