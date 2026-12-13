import OwinoInteractiveLoader from '@/components/common/OwinoInteractiveLoader';

export default function NewExpenseLoading() {
  return (
    <OwinoInteractiveLoader
      variant="inline"
      statusText="Opening expense composer..."
      className="min-h-[30vh]"
    />
  );
}
