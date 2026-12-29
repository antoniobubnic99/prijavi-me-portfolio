import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Prijava',
  description: 'Prijavite se u račun i upravljajte prijavama na natječaje iz Narodnih novina.',
};

export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
