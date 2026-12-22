"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Loader2, MessageSquare } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { startConversationAction } from "../../messages/actions"

interface SendMessageButtonProps {
  userId: string
  className?: string
}

export function SendMessageButton({ userId, className }: SendMessageButtonProps) {
  const router = useRouter()
  const [isPending, startTransition] = React.useTransition()

  const handleClick = () => {
    toast.loading("Abriendo conversación...", { id: "open-conv" })
    startTransition(async () => {
      const result = await startConversationAction(userId)
      if (result?.error) {
        toast.error(result.error, { id: "open-conv" })
        return
      }

      if (result?.conversationId) {
        toast.dismiss("open-conv")
        router.push(`/messages/${result.conversationId}`)
        router.refresh()
      }
    })
  }

  return (
    <Button
      type="button"
      onClick={handleClick}
      disabled={isPending}
      className={cn(
        "min-h-11 w-full shrink-0 gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-sm hover:bg-accent sm:w-auto",
        className
      )}
    >
      {isPending ? (
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
      ) : (
        <MessageSquare className="h-4 w-4" aria-hidden="true" />
      )}
      <span>Mensaje privado</span>
    </Button>
  )
}
