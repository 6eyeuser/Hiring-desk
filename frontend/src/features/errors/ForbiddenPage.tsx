import { Link } from 'react-router-dom';

import { Card } from '../../components/primitives/Card';

export default function ForbiddenPage() {
  return (
    <Card className="card" style={{ textAlign: 'center', padding: 56 }}>
      <p className="eyebrow">403</p>
      <h1 style={{ fontSize: 26, marginTop: 6 }}>Your role cannot open this page</h1>
      <p className="small muted" style={{ marginTop: 8 }}>
        Ask an admin if you need access. Read-only work still works everywhere else.
      </p>
      <p style={{ marginTop: 20 }}>
        <Link to="/app" className="btn">
          Back to dashboard
        </Link>
      </p>
    </Card>
  );
}
