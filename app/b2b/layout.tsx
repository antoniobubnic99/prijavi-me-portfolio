import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Rješenje za agencije i HR timove',
  description: 'Automatizirana prijava na natječaje za HR agencije, recruitere i javne ustanove. Centralizirana naplata i B2B dashboard.',
};

export default function B2bLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
