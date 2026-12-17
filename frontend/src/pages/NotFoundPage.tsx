import { Link } from 'react-router';
import { PageHeading } from '../components/ui/basics';

export function NotFoundPage() {
  return (
    <>
      <PageHeading title="That page diverged">There is nothing at this address.</PageHeading>
      <Link className="btn btn-primary" to="/">
        Back to the playground
      </Link>
    </>
  );
}
