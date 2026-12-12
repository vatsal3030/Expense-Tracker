'use client';

import React, { Suspense, useEffect } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import AppLayout from '@/components/layout/AppLayout';
import { ListRowsSkeleton, PageHeaderSkeleton } from '@/components/ui/Skeletons';
import { routes } from '@/lib/routes';

function ExpenseEditRedirectContent() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const id = params?.id as string;
  const groupId = searchParams.get('groupId');

  useEffect(() => {
    if (id) {
      const qs = new URLSearchParams({ edit: id });
      if (groupId) qs.set('groupId', groupId);
      router.replace(`${routes.expenseNew}?${qs.toString()}`);
    }
  }, [id, groupId, router]);

  return (
    <AppLayout>
      <div className="space-y-4">
        <PageHeaderSkeleton hasActions={false} />
        <ListRowsSkeleton rows={3} />
      </div>
    </AppLayout>
  );
}

export default function ExpenseEditRedirectPage() {
  return (
    <Suspense
      fallback={
        <AppLayout>
          <div className="space-y-4">
            <PageHeaderSkeleton hasActions={false} />
            <ListRowsSkeleton rows={3} />
          </div>
        </AppLayout>
      }
    >
      <ExpenseEditRedirectContent />
    </Suspense>
  );
}
