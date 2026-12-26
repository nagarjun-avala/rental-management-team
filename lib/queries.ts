"use client"
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query"
import type {
  AdminKycItemDTO,
  AdminKycListDTO,
  AdminKycUserDTO,
  AdminReportKey,
  AdminReportsOverviewDTO,
  AdminReviewDTO,
  AdminReviewListDTO,
  KycDocStatus,
  KycDocType,
  ReportFrequency,
  ReportRunDTO,
  ReportScheduleDTO,
  ReportTableDTO,
  AdminAuditListDTO,
  AdminCreateInput,
  AdminDTO,
  AdminTeamSecurityInput,
  AdminTemporaryPasswordDTO,
  AdminUpdateInput,
  AdminListingDetailDTO,
  AdminListingListDTO,
  AdminSetActiveInput,
  AdminStatsDTO,
  AdminVersionsDTO,
  AdminTakedownInput,
  AdminUserDetailDTO,
  AdminUserListDTO,
  AdminUserRowDTO,
  AdminLedgerListDTO,
  AdminPaymentListDTO,
  AdminPaymentRowDTO,
  AdminPaymentStatsDTO,
  AdminPayoutAccountInput,
  AdminPayoutAccountRowDTO,
  BillingRunResultDTO,
  AdminDisputeDetailDTO,
  AdminDisputeListDTO,
  AdminDisputeResolveInput,
  AdminTicketRowDTO,
  PlatformSettingsDTO,
  AdminScoreMovementDTO,
  AdminScoreStatsDTO,
  AdminUserScoresDTO,
  ScoreAppealDTO,
  ScoreAppealStatus,
  SeriousEventKind,
} from "@/contracts"
import { api } from "./api"

/** Builds ?a=1&b=2, skipping empty values. */
function qs(params: Record<string, string | number | undefined | null>) {
  const s = new URLSearchParams()
  for (const [k, v] of Object.entries(params))
    if (v !== undefined && v !== null && v !== "") s.set(k, String(v))
  const out = s.toString()
  return out ? `?${out}` : ""
}

export const useStats = () =>
  useQuery({
    queryKey: ["admin", "stats"],
    queryFn: () => api<AdminStatsDTO>("/admin/stats"),
  })

/** Deployed versions of the API and the tenant/owner apps, for the footer. They only change on a deploy. */
export const useVersions = () =>
  useQuery({
    queryKey: ["admin", "system", "versions"],
    queryFn: () => api<AdminVersionsDTO>("/admin/system/versions"),
    staleTime: 5 * 60_000,
  })

export interface UserFilters {
  q?: string
  role?: string
  status?: string
  page?: number
}
export const useUsers = (f: UserFilters) =>
  useQuery({
    queryKey: ["admin", "users", f],
    queryFn: () =>
      api<AdminUserListDTO>(`/admin/users${qs({ ...f, pageSize: 20 })}`),
    placeholderData: keepPreviousData,
  })

export const useUser = (id: string) =>
  useQuery({
    queryKey: ["admin", "user", id],
    queryFn: () => api<AdminUserDetailDTO>(`/admin/users/${id}`),
  })

export interface ListingFilters {
  tab?: string
  q?: string
  city?: string
  page?: number
}
export const useListings = (f: ListingFilters) =>
  useQuery({
    queryKey: ["admin", "listings", f],
    queryFn: () =>
      api<AdminListingListDTO>(`/admin/listings${qs({ ...f, pageSize: 20 })}`),
    placeholderData: keepPreviousData,
  })

export const useListing = (id: string | null) =>
  useQuery({
    queryKey: ["admin", "listing", id],
    queryFn: () => api<AdminListingDetailDTO>(`/admin/listings/${id}`),
    enabled: !!id,
  })

export interface AuditFilters {
  action?: string
  adminId?: string
  q?: string
  days?: number
  page?: number
}
export const useAudit = (f: AuditFilters) =>
  useQuery({
    queryKey: ["admin", "audit", f],
    queryFn: () =>
      api<AdminAuditListDTO>(`/admin/audit${qs({ ...f, pageSize: 25 })}`),
    placeholderData: keepPreviousData,
  })

/** Every admin write changes counts, lists and the audit log, so refresh all admin queries after one. */
function useInvalidateAdmin() {
  const qc = useQueryClient()
  return () => qc.invalidateQueries({ queryKey: ["admin"] })
}

export function useSetUserActive() {
  const done = useInvalidateAdmin()
  return useMutation({
    mutationFn: ({ id, ...body }: AdminSetActiveInput & { id: string }) =>
      api<AdminUserRowDTO>(`/admin/users/${id}/active`, {
        method: "POST",
        json: body,
      }),
    onSuccess: done,
  })
}

export function useRevokeSessions() {
  const done = useInvalidateAdmin()
  return useMutation({
    mutationFn: ({ id, note }: { id: string; note?: string }) =>
      api<{ revoked: number }>(`/admin/users/${id}/sessions/revoke`, {
        method: "POST",
        json: { note },
      }),
    onSuccess: done,
  })
}

export function useTakedown() {
  const done = useInvalidateAdmin()
  return useMutation({
    mutationFn: ({ id, ...body }: AdminTakedownInput & { id: string }) =>
      api<AdminListingDetailDTO>(`/admin/listings/${id}/takedown`, {
        method: "POST",
        json: body,
      }),
    onSuccess: done,
  })
}

export function useListingAction(action: "restore" | "reports/dismiss") {
  const done = useInvalidateAdmin()
  return useMutation({
    mutationFn: ({ id, note }: { id: string; note?: string }) =>
      api<AdminListingDetailDTO>(`/admin/listings/${id}/${action}`, {
        method: "POST",
        json: { note },
      }),
    onSuccess: done,
  })
}

export const useTeam = () =>
  useQuery({
    queryKey: ["admin", "team"],
    queryFn: () => api<{ items: AdminDTO[] }>("/admin/team"),
  })

export function useCreateAdmin() {
  const done = useInvalidateAdmin()
  return useMutation({
    mutationFn: (body: AdminCreateInput) =>
      api<AdminDTO>("/admin/team", { method: "POST", json: body }),
    onSuccess: done,
  })
}

/**
 * Super admins: set a temporary password for another admin (returned once) or reset their two-factor sign-in.
 * Like every team change, these need the acting admin's password (and 2FA code when theirs is on).
 */
export function useTemporaryPassword() {
  const done = useInvalidateAdmin()
  return useMutation({
    mutationFn: ({ id, ...body }: AdminTeamSecurityInput & { id: string }) =>
      api<AdminTemporaryPasswordDTO>(`/admin/team/${id}/temporary-password`, {
        method: "POST",
        json: body,
      }),
    onSuccess: done,
  })
}

export function useResetTwoFactor() {
  const done = useInvalidateAdmin()
  return useMutation({
    mutationFn: ({ id, ...body }: AdminTeamSecurityInput & { id: string }) =>
      api<AdminDTO>(`/admin/team/${id}/2fa/reset`, {
        method: "POST",
        json: body,
      }),
    onSuccess: done,
  })
}

export function useUpdateAdmin() {
  const done = useInvalidateAdmin()
  return useMutation({
    mutationFn: ({ id, ...body }: AdminUpdateInput & { id: string }) =>
      api<AdminDTO>(`/admin/team/${id}`, { method: "PATCH", json: body }),
    onSuccess: done,
  })
}

// ---------- Stage 2: payments and ledger ----------
export interface PaymentFilters {
  status?: string
  channel?: string
  q?: string
  page?: number
}
export const usePaymentStats = () =>
  useQuery({
    queryKey: ["admin", "payments", "stats"],
    queryFn: () => api<AdminPaymentStatsDTO>("/admin/payments/stats"),
  })
export const usePayments = (f: PaymentFilters) =>
  useQuery({
    queryKey: ["admin", "payments", "list", f],
    queryFn: () =>
      api<AdminPaymentListDTO>(`/admin/payments${qs({ ...f, pageSize: 20 })}`),
    placeholderData: keepPreviousData,
  })
export const useLedger = (f: {
  account?: string
  leaseId?: string
  page?: number
}) =>
  useQuery({
    queryKey: ["admin", "payments", "ledger", f],
    queryFn: () =>
      api<AdminLedgerListDTO>(
        `/admin/payments/ledger${qs({ ...f, pageSize: 25 })}`
      ),
    placeholderData: keepPreviousData,
  })
export const usePayoutAccounts = (status?: string) =>
  useQuery({
    queryKey: ["admin", "payments", "payout-accounts", status ?? "all"],
    queryFn: () =>
      api<{ items: AdminPayoutAccountRowDTO[] }>(
        `/admin/payments/payout-accounts${qs({ status })}`
      ),
  })

export function useRefund() {
  const done = useInvalidateAdmin()
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      api<AdminPaymentRowDTO>(`/admin/payments/${id}/refund`, {
        method: "POST",
        json: { reason },
      }),
    onSuccess: done,
  })
}
export function usePayoutAction() {
  const done = useInvalidateAdmin()
  return useMutation({
    mutationFn: ({ id, ...body }: AdminPayoutAccountInput & { id: string }) =>
      api<AdminPayoutAccountRowDTO>(`/admin/payments/payout-accounts/${id}`, {
        method: "POST",
        json: body,
      }),
    onSuccess: done,
  })
}
export function useRunBilling() {
  const done = useInvalidateAdmin()
  return useMutation({
    mutationFn: () =>
      api<BillingRunResultDTO>("/admin/payments/billing/run", {
        method: "POST",
      }),
    onSuccess: done,
  })
}

// ---------- Phase 3: disputes, late tickets, platform settings ----------
export interface DisputeFilters {
  status?: string
  kind?: string
  assignee?: string
  open?: "true" | "false"
  page?: number
}
export const useDisputes = (f: DisputeFilters) =>
  useQuery({
    queryKey: ["admin", "disputes", f],
    queryFn: () =>
      api<AdminDisputeListDTO>(`/admin/disputes${qs({ ...f, pageSize: 25 })}`),
    placeholderData: keepPreviousData,
  })

export const useDispute = (id: string | null) =>
  useQuery({
    queryKey: ["admin", "dispute", id],
    queryFn: () => api<AdminDisputeDetailDTO>(`/admin/disputes/${id}`),
    enabled: !!id,
  })

export function useDisputeAction() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({
      id,
      action,
      body,
    }: {
      id: string
      action: "assign" | "events" | "resolve"
      body:
        { adminId: string | null } | { body: string } | AdminDisputeResolveInput
    }) =>
      api<AdminDisputeDetailDTO>(`/admin/disputes/${id}/${action}`, {
        method: "POST",
        json: body,
      }),
    onSuccess: (d) => {
      qc.setQueryData(["admin", "dispute", d.id], d)
      qc.invalidateQueries({ queryKey: ["admin"] })
    },
  })
}

export const useLateTickets = (userId?: string) =>
  useQuery({
    queryKey: ["admin", "tickets", userId ?? "breached"],
    queryFn: () =>
      api<{ items: AdminTicketRowDTO[] }>(
        `/admin/tickets${qs(userId ? { userId } : { breached: "true" })}`
      ),
  })

export const useSettings = () =>
  useQuery({
    queryKey: ["admin", "settings"],
    queryFn: () => api<PlatformSettingsDTO>("/admin/settings"),
  })

export function useSaveSettings() {
  const done = useInvalidateAdmin()
  return useMutation({
    mutationFn: (body: { repairCreditCapBps: number }) =>
      api<PlatformSettingsDTO>("/admin/settings", {
        method: "PUT",
        json: body,
      }),
    onSuccess: done,
  })
}

// ---------- Stage 4: HomeTrust ----------
export const useScoreStats = (enabled = true) =>
  useQuery({
    queryKey: ["admin", "scores", "stats"],
    queryFn: () => api<AdminScoreStatsDTO>("/admin/scores/stats"),
    enabled,
  })
export const useScoreMovements = (days = 30) =>
  useQuery({
    queryKey: ["admin", "scores", "movements", days],
    queryFn: () =>
      api<{ items: AdminScoreMovementDTO[]; days: number }>(
        `/admin/scores/movements${qs({ days })}`
      ),
  })
export const useScoreAppeals = (status?: ScoreAppealStatus, enabled = true) =>
  useQuery({
    queryKey: ["admin", "scores", "appeals", status ?? "all"],
    queryFn: () =>
      api<{ items: ScoreAppealDTO[] }>(
        `/admin/scores/appeals${qs({ status })}`
      ),
    enabled,
  })
export const useUserScores = (userId: string, enabled = true) =>
  useQuery({
    queryKey: ["admin", "scores", "user", userId],
    queryFn: () => api<AdminUserScoresDTO>(`/admin/scores/users/${userId}`),
    enabled,
  })

export function useDecideAppeal() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({
      id,
      decision,
      correction,
      note,
    }: {
      id: string
      decision: "UPHOLD" | "REJECT"
      correction?: "REMOVE" | "CORRECT"
      note: string
    }) =>
      api<ScoreAppealDTO>(`/admin/scores/appeals/${id}/decide`, {
        method: "POST",
        json: { decision, correction, note },
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin"] }),
  })
}

export function useRecordSeriousEvent(userId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: {
      kind: SeriousEventKind
      severity: number
      occurredOn: string
      reason: string
    }) =>
      api(`/admin/scores/users/${userId}/serious-events`, {
        method: "POST",
        json: body,
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin"] }),
  })
}

// ---------- Phase 5 (admin stage 5): KYC, review moderation, reports ----------
export const useKycQueue = (q: {
  status?: KycDocStatus
  type?: KycDocType
  role?: string
  q?: string
  page?: number
}) =>
  useQuery({
    queryKey: ["admin", "kyc", q],
    queryFn: () => api<AdminKycListDTO>(`/admin/kyc${qs(q)}`),
    placeholderData: keepPreviousData,
  })
export const useKycUser = (userId?: string) =>
  useQuery({
    queryKey: ["admin", "kyc", "user", userId],
    queryFn: () => api<AdminKycUserDTO>(`/admin/kyc/users/${userId}`),
    enabled: !!userId,
  })
export function useDecideKyc() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({
      id,
      ...body
    }: {
      id: string
      decision: "APPROVE" | "REJECT"
      reason?: string
      legalName?: string
      expiresAt?: string
      monthlyIncomePaise?: number
    }) =>
      api<AdminKycItemDTO>(`/admin/kyc/documents/${id}/decide`, {
        method: "POST",
        json: body,
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin"] }),
  })
}

export const useAdminReviews = (
  filter: "reported" | "hidden" | "all",
  page = 1
) =>
  useQuery({
    queryKey: ["admin", "reviews", filter, page],
    queryFn: () =>
      api<AdminReviewListDTO>(`/admin/reviews${qs({ filter, page })}`),
    placeholderData: keepPreviousData,
  })
export function useModerateReview() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({
      id,
      action,
      reason,
    }: {
      id: string
      action: "hide" | "unhide" | "dismiss"
      reason?: string
    }) =>
      api<AdminReviewDTO>(`/admin/reviews/${id}/${action}`, {
        method: "POST",
        json: reason ? { reason } : {},
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin"] }),
  })
}

export const useReportsOverview = () =>
  useQuery({
    queryKey: ["admin", "reports"],
    queryFn: () => api<AdminReportsOverviewDTO>("/admin/reports"),
  })
export const useReport = (key: AdminReportKey | null, months = 6) =>
  useQuery({
    queryKey: ["admin", "reports", key, months],
    queryFn: () =>
      api<ReportTableDTO>(`/admin/reports/${key}${qs({ months })}`),
    enabled: !!key,
  })
export function useRunReport() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ key, months }: { key: AdminReportKey; months: number }) =>
      api<{ run: ReportRunDTO; table: ReportTableDTO }>(
        `/admin/reports/${key}/run`,
        { method: "POST", json: { months } }
      ),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin", "reports"] }),
  })
}
export function useSaveSchedule() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({
      id,
      ...body
    }: {
      id?: string
      key?: AdminReportKey
      frequency?: ReportFrequency
      recipients?: string[]
      enabled?: boolean
    }) =>
      id
        ? api<ReportScheduleDTO>(`/admin/reports/schedules/${id}`, {
            method: "PATCH",
            json: body,
          })
        : api<ReportScheduleDTO>("/admin/reports/schedules", {
            method: "POST",
            json: body,
          }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin", "reports"] }),
  })
}
export function useDeleteSchedule() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) =>
      api(`/admin/reports/schedules/${id}`, { method: "DELETE" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin", "reports"] }),
  })
}
