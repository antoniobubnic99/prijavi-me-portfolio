import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Besplatna registracija',
  description: 'Kreirajte besplatni račun i počnite se prijavljati na natječaje bez odlaska na poštu.',
};

export default function RegisterLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
