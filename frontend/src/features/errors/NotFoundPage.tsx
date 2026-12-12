import { Link } from 'react-router-dom';

import { Card } from '../../components/primitives/Card';

export default function NotFoundPage() {
  return (
    <Card className="card" style={{ textAlign: 'center', padding: 56 }}>
      <p className="eyebrow">404</p>
      <h1 style={{ fontSize: 26, marginTop: 6 }}>This page is not on the desk</h1>
      <p className="small muted" style={{ marginTop: 8 }}>
        The link may be old, or the record was removed.
      </p>
      <p style={{ marginTop: 20 }}>
        <Link to="/app" className="btn">
          Back to dashboard
        </Link>
      </p>
    </Card>
  );
}
