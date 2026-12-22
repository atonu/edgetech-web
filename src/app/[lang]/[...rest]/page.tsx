import { notFound } from 'next/navigation';

/** Any unknown address shows the shop's own 404 page. */
export default function UnknownPage() {
  notFound();
}
