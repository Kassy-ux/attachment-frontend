import { Construction } from 'lucide-react';
import { EmptyState, PageHeader } from '../components/ui';

interface PlaceholderPageProps {
  title: string;
}

export default function PlaceholderPage({ title }: PlaceholderPageProps) {
  return (
    <div>
      <PageHeader title={title} subtitle="This section is ready for implementation." />
      <EmptyState
        icon={<Construction size={32} />}
        title="Page not built yet"
        description="The route and navigation are wired up, but the feature screen still needs to be implemented."
      />
    </div>
  );
}
