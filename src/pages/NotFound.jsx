import Button from '../components/common/Button';
import Card from '../components/common/Card';

export default function NotFound() {
  return (
    <section className="py-20 bg-cream">
      <div className="mx-auto max-w-lg px-4 text-center">
        <Card className="p-10">
          <p className="font-heading text-5xl font-bold text-primary">404</p>
          <h1 className="mt-3 font-heading text-2xl font-bold text-dark-green">
            Page Not Found
          </h1>
          <p className="mt-2 text-sm text-dark-green/75">
            The page you are looking for does not exist or has been moved.
          </p>
          <div className="mt-6">
            <Button variant="primary" to="/">
              Back to Home
            </Button>
          </div>
        </Card>
      </div>
    </section>
  );
}
