import { Link } from 'react-router-dom';
import { Button } from '../components/ui/Button';

export function NotFoundPage() {
  return (
    <div className="mx-auto max-w-md py-16 text-center">
      <h1 className="text-3xl font-semibold">Page not found</h1>
      <p className="mt-2 text-sm text-[var(--color-muted)]">
        The page you requested does not exist.
      </p>
      <div className="mt-6">
        <Link to="/">
          <Button variant="secondary">Return Home</Button>
        </Link>
      </div>
    </div>
  );
}

export function ForbiddenPage() {
  return (
    <div className="mx-auto max-w-md py-16 text-center">
      <h1 className="text-3xl font-semibold">Access restricted</h1>
      <p className="mt-2 text-sm text-[var(--color-muted)]">
        You do not have permission to view this page.
      </p>
    </div>
  );
}
