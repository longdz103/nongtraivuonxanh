/** CONTROLLER — nội dung công khai và liên hệ */
import { useMutation, useQuery } from '@tanstack/react-query';
import { contentService } from '@/services/content.service';
import type { ContactForm } from '@/models/content';

export const usePage = (slug: string) => useQuery({ queryKey: ['page', slug], queryFn: () => contentService.page(slug), staleTime: 10 * 60_000 });
export const useFaq = () => useQuery({ queryKey: ['faq'], queryFn: contentService.faq, staleTime: 10 * 60_000 });
export const useStoreInfo = () => useQuery({ queryKey: ['store-info'], queryFn: contentService.store, staleTime: 30 * 60_000 });
export const useContact = () => useMutation({ mutationFn: (v: ContactForm) => contentService.contact(v) });
