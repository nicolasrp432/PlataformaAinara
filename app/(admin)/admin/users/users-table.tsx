"use client"

import { useState, useTransition } from "react"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { getInitials } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  MoreHorizontal,
  CheckCircle2,
  XCircle,
  Clock,
  Users,
  ShieldAlert,
  Loader2,
  KeyRound,
  Infinity as InfinityIcon,
} from "lucide-react"
import {
  updateUserAccessAction,
  updateUserLifetimeAccessAction,
  updateUserRoleAction,
  adminSetUserPasswordAction,
} from "./actions"
import { toast } from "sonner"
import { useIsMobile } from "@/lib/hooks/use-is-mobile"

interface UserRow {
  id: string
  full_name: string | null
  email: string | null
  role: string | null
  access_status: string | null
  has_lifetime_access: boolean | null
  level: number | null
  xp: number | null
  created_at: string | null
}

interface UsersTableProps {
  users: UserRow[]
}

const accessStatusConfig = {
  approved: {
    label: "Suscrito",
    icon: CheckCircle2,
    className: "border-transparent bg-[#DDEFE0] text-success-strong",
  },
  pending: {
    label: "Sin suscripción",
    icon: Clock,
    className: "border-transparent bg-[#FFF6DF] text-primary-strong",
  },
  suspended: {
    label: "Suspendido",
    icon: XCircle,
    className: "border-transparent bg-danger-soft text-danger-strong",
  },
}

const roleConfig = {
  admin: { label: "Admin", className: "bg-forest border-transparent text-white" },
  mentor: { label: "Mentor", className: "bg-[#F3EFFB] border-transparent text-forest" },
  student: { label: "Estudiante", className: "border-transparent px-0 font-medium text-muted-foreground" },
}

function formatDate(dateStr: string | null) {
  if (!dateStr) return "—"
  return new Date(dateStr).toLocaleDateString("es-ES", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  })
}

function ResetPasswordDialog({
  user,
  open,
  onOpenChange,
}: {
  user: UserRow
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const [isPending, startTransition] = useTransition()
  const [password, setPassword] = useState("")

  function handleSubmit() {
    startTransition(async () => {
      const res = await adminSetUserPasswordAction(user.id, password)
      if (res.success) {
        toast.success(
          `Contraseña actualizada para ${user.full_name || user.email || "usuario"}`
        )
        setPassword("")
        onOpenChange(false)
      } else {
        toast.error(res.error || "Error al actualizar la contraseña")
      }
    })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            
            Restablecer contraseña
          </DialogTitle>
          <DialogDescription>
            Define una contraseña temporal para{" "}
            <span className="font-medium text-foreground">
              {user.full_name || user.email || "este usuario"}
            </span>
            . Comunícasela por un canal seguro y recomiéndale cambiarla desde
            su perfil.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-2 py-2">
          <Label htmlFor={`new-password-${user.id}`}>Nueva contraseña</Label>
          <Input
            id={`new-password-${user.id}`}
            type="password"
            autoComplete="new-password"
            placeholder="Mínimo 8 caracteres"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            disabled={isPending}
          />
        </div>
        <DialogFooter>
          <Button
            variant="ghost"
            onClick={() => onOpenChange(false)}
            disabled={isPending}
          >
            Cancelar
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={isPending || password.length < 8}
          >
            {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Actualizar contraseña
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function UserActions({ user }: { user: UserRow }) {
  const [isPending, startTransition] = useTransition()
  const isMobile = useIsMobile()
  const [open, setOpen] = useState(false)
  const [passwordDialogOpen, setPasswordDialogOpen] = useState(false)

  function handleAccess(status: "pending" | "approved" | "suspended") {
    startTransition(async () => {
      const res = await updateUserAccessAction(user.id, status)
      if (res.success) {
        toast.success(
          status === "approved"
            ? `Acceso aprobado para ${user.full_name || "usuario"}`
            : status === "suspended"
            ? `Acceso suspendido para ${user.full_name || "usuario"}`
            : `Estado actualizado para ${user.full_name || "usuario"}`
        )
      } else {
        toast.error(res.error || "Error al actualizar acceso")
      }
    })
  }

  /**
   * Acceso permanente concedido a mano, sin pasar por Stripe. Escribe la misma
   * columna que el pago único, así que para el resto de la plataforma es
   * indistinguible de haberlo comprado.
   */
  function handleLifetime(grant: boolean) {
    startTransition(async () => {
      const res = await updateUserLifetimeAccessAction(user.id, grant)
      if (res.success) {
        toast.success(
          grant
            ? `Acceso permanente concedido a ${user.full_name || "usuario"}`
            : `Acceso permanente retirado a ${user.full_name || "usuario"}`
        )
      } else {
        toast.error(res.error || "Error al actualizar el acceso permanente")
      }
    })
  }

  function handleRole(role: "student" | "mentor" | "admin") {
    startTransition(async () => {
      const res = await updateUserRoleAction(user.id, role)
      if (res.success) {
        toast.success(`Rol actualizado para ${user.full_name || "usuario"}`)
      } else {
        toast.error(res.error || "Error al actualizar rol")
      }
    })
  }

  const triggerButton = (
    <Button variant="ghost" size="icon" disabled={isPending} aria-label={`Gestionar ${user.full_name || user.email || "usuario"}`}>
      {isPending ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : (
        <MoreHorizontal className="h-4 w-4" />
      )}
    </Button>
  )

  // En mobile: bottom sheet con acciones táctiles grandes
  if (isMobile) {
    const closeAnd = (fn: () => void) => () => {
      setOpen(false)
      fn()
    }
    return (
      <>
        <span onClick={() => setOpen(true)}>{triggerButton}</span>
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetContent side="bottom">
            <SheetHeader>
              <SheetTitle>{user.full_name || "Usuario"}</SheetTitle>
              <SheetDescription className="sr-only">
                Gestiona el acceso, la suscripción, el rol y la contraseña de este usuario.
              </SheetDescription>
            </SheetHeader>
            <div className="space-y-1">
              <p className="px-1 pb-1 text-sm font-semibold text-muted-foreground">Acceso permanente</p>
              <Button variant="ghost" className="w-full justify-start h-12 text-success-strong" disabled={user.has_lifetime_access === true} onClick={closeAnd(() => handleLifetime(true))}>
                <InfinityIcon className="mr-3 h-5 w-5" /> Conceder sin pagar
              </Button>
              <Button variant="ghost" className="w-full justify-start h-12" disabled={user.has_lifetime_access !== true} onClick={closeAnd(() => handleLifetime(false))}>
                <XCircle className="mr-3 h-5 w-5" /> Retirar acceso permanente
              </Button>
              <p className="px-1 pt-3 pb-1 text-sm font-semibold text-muted-foreground">Suscripción</p>
              <Button variant="ghost" className="w-full justify-start h-12 text-success-strong" disabled={user.access_status === "approved"} onClick={closeAnd(() => handleAccess("approved"))}>
                <CheckCircle2 className="mr-3 h-5 w-5" /> Activar (con mentoría)
              </Button>
              <Button variant="ghost" className="w-full justify-start h-12" disabled={user.access_status === "pending"} onClick={closeAnd(() => handleAccess("pending"))}>
                <Clock className="mr-3 h-5 w-5" /> Desactivar suscripción
              </Button>
              <Button variant="ghost" className="w-full justify-start h-12 text-danger-strong" disabled={user.access_status === "suspended"} onClick={closeAnd(() => handleAccess("suspended"))}>
                <XCircle className="mr-3 h-5 w-5" /> Suspender acceso
              </Button>
              <p className="px-1 pt-3 pb-1 text-sm font-semibold text-muted-foreground">Rol</p>
              <Button variant="ghost" className="w-full justify-start h-12" disabled={user.role === "student"} onClick={closeAnd(() => handleRole("student"))}>
                <Users className="mr-3 h-5 w-5" /> Estudiante
              </Button>
              <Button variant="ghost" className="w-full justify-start h-12" disabled={user.role === "mentor"} onClick={closeAnd(() => handleRole("mentor"))}>
                <ShieldAlert className="mr-3 h-5 w-5" /> Mentor
              </Button>
              <p className="px-1 pt-3 pb-1 text-sm font-semibold text-muted-foreground">Seguridad</p>
              <Button variant="ghost" className="w-full justify-start h-12" onClick={closeAnd(() => setPasswordDialogOpen(true))}>
                <KeyRound className="mr-3 h-5 w-5" /> Restablecer contraseña
              </Button>
            </div>
          </SheetContent>
        </Sheet>
        <ResetPasswordDialog
          user={user}
          open={passwordDialogOpen}
          onOpenChange={setPasswordDialogOpen}
        />
      </>
    )
  }

  return (
    <>
    <DropdownMenu>
      <DropdownMenuTrigger asChild>{triggerButton}</DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuLabel>Acceso permanente</DropdownMenuLabel>
        <DropdownMenuItem
          onClick={() => handleLifetime(true)}
          disabled={user.has_lifetime_access === true}
          className="text-success-strong focus:text-success-strong"
        >
          <InfinityIcon className="mr-2 h-4 w-4" />
          Conceder sin pagar
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={() => handleLifetime(false)}
          disabled={user.has_lifetime_access !== true}
        >
          <XCircle className="mr-2 h-4 w-4" />
          Retirar
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuLabel>Suscripción</DropdownMenuLabel>
        <DropdownMenuItem
          onClick={() => handleAccess("approved")}
          disabled={user.access_status === "approved"}
          className="text-success-strong focus:text-success-strong"
        >
          <CheckCircle2 className="mr-2 h-4 w-4" />
          Activar (con mentoría)
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={() => handleAccess("pending")}
          disabled={user.access_status === "pending"}
        >
          <Clock className="mr-2 h-4 w-4" />
          Desactivar
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={() => handleAccess("suspended")}
          disabled={user.access_status === "suspended"}
          className="text-danger-strong focus:text-danger-strong"
        >
          <XCircle className="mr-2 h-4 w-4" />
          Suspender acceso
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuLabel>Rol</DropdownMenuLabel>
        <DropdownMenuItem
          onClick={() => handleRole("student")}
          disabled={user.role === "student"}
        >
          <Users className="mr-2 h-4 w-4" />
          Estudiante
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={() => handleRole("mentor")}
          disabled={user.role === "mentor"}
        >
          <ShieldAlert className="mr-2 h-4 w-4" />
          Mentor
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuLabel>Seguridad</DropdownMenuLabel>
        <DropdownMenuItem onClick={() => setPasswordDialogOpen(true)}>
          <KeyRound className="mr-2 h-4 w-4" />
          Restablecer contraseña
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
    <ResetPasswordDialog
      user={user}
      open={passwordDialogOpen}
      onOpenChange={setPasswordDialogOpen}
    />
    </>
  )
}

export function UsersTable({ users }: UsersTableProps) {
  return (
    <div className="overflow-x-auto rounded-xl border border-hairline bg-card md:px-2">
          <Table className="admin-users-table">
            <TableHeader>
              <TableRow>
                <TableHead>Usuario</TableHead>
                <TableHead>Rol</TableHead>
                <TableHead>Acceso</TableHead>
                <TableHead className="hidden sm:table-cell">Nivel / XP</TableHead>
                <TableHead className="hidden md:table-cell">Registro</TableHead>
                <TableHead className="w-12"><span className="sr-only">Acciones</span></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {users.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-12 text-center text-muted-foreground">
                    Nadie coincide con esa búsqueda. Prueba con otro nombre o quita los filtros.
                  </TableCell>
                </TableRow>
              ) : (
                users.map((user) => {
                  const statusKey =
                    (user.access_status as keyof typeof accessStatusConfig) ?? "pending"
                  const roleKey =
                    (user.role as keyof typeof roleConfig) ?? "student"
                  const statusCfg =
                    accessStatusConfig[statusKey] ?? accessStatusConfig.pending
                  const roleCfg = roleConfig[roleKey] ?? roleConfig.student
                  const StatusIcon = statusCfg.icon

                  return (
                    <TableRow key={user.id}>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <Avatar className="size-10 shrink-0">
                            <AvatarFallback className="bg-forest-soft text-sm font-semibold text-forest">
                              {getInitials(user.full_name || user.email || "?")}
                            </AvatarFallback>
                          </Avatar>
                          <div className="min-w-0">
                            <p className="truncate text-base font-semibold text-forest">
                              {user.full_name || "Sin nombre"}
                            </p>
                            <p className="truncate text-sm text-muted-foreground">
                              {user.email || "—"}
                            </p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className={`text-xs ${roleCfg.className}`}>
                          {roleCfg.label}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant="outline"
                          className={`flex w-fit items-center gap-1 text-xs ${statusCfg.className}`}
                        >
                          <StatusIcon className="h-3 w-3" />
                          {statusCfg.label}
                        </Badge>
                        {/* El acceso permanente es independiente de la
                            suscripción, así que se muestra aparte: sin esto no
                            hay forma de ver quién lo tiene. */}
                        {user.has_lifetime_access === true && (
                          <Badge
                            variant="outline"
                            className="mt-1 gap-1 border-transparent bg-[#FFF6DF] text-primary-strong"
                          >
                            <InfinityIcon className="h-3 w-3" />
                            Permanente
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="hidden sm:table-cell">
                        <span className="text-sm text-muted-foreground">
                          Nivel {user.level ?? 1} · {(user.xp ?? 0).toLocaleString("es-ES")} XP
                        </span>
                      </TableCell>
                      <TableCell className="hidden md:table-cell">
                        <span className="text-sm text-muted-foreground">
                          {formatDate(user.created_at)}
                        </span>
                      </TableCell>
                      <TableCell>
                        <UserActions user={user} />
                      </TableCell>
                    </TableRow>
                  )
                })
              )}
            </TableBody>
          </Table>
    </div>
  )
}
