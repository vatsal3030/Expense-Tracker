'use client';

import React, { useEffect } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import BrandLoader from '@/components/common/BrandLoader';

export default function ExpenseEditRedirectPage() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const id = params?.id as string;
  const groupId = searchParams.get('groupId');

  useEffect(() => {
    if (id) {
      const url = groupId
        ? `/expenses/new?edit=${id}&groupId=${groupId}`
        : `/expenses/new?edit=${id}`;
      router.replace(url);
    }
  }, [id, groupId, router]);

  return <BrandLoader statusText="Opening expense editor..." />;
}
