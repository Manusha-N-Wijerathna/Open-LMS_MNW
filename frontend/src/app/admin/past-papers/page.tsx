'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { AdminSidebar } from '@/components/admin/AdminSidebar'

export default function AdminPastPapersRedirectPage() {
  const router = useRouter()

  useEffect(() => {
    router.replace('/admin/dashboard?tab=past-papers')
  }, [router])

  return (
    <div className="min-h-screen bg-[#F4F7FA] text-[#112A45] flex">
      <AdminSidebar
        activeTab="past-papers"
        isOpen={true}
        onClose={() => {}}
      />
      <div className="flex-1 flex flex-col items-center justify-center p-8">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/graduation.svg"
          alt="Loading"
          className="w-24 h-24 object-contain animate-pulse"
        />
        <p className="mt-4 text-sm text-[#112A45] font-bold tracking-wide animate-pulse">
          Opening Past Papers Archive in Admin Dashboard...
        </p>
      </div>
    </div>
  )
}
