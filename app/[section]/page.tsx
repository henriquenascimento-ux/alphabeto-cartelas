import { notFound } from 'next/navigation';
import Home from '../page';
import { parseAppPath } from '@/ui/src/utils/appRoutes';

export default async function MenuPage({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  if (!parseAppPath(`/${encodeURIComponent(section)}`)) notFound();
  return <Home />;
}
