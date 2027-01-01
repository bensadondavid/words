'use client'

import { forgetDeck } from '@/lib/study/offline'
import { LogOut } from "lucide-react"
import { useState } from 'react'
import { useRouter } from "next/navigation"
import { toast } from 'sonner'

import { authClient } from "@/lib/auth/auth-client"
import { Button } from "./button"

export const LogOutBtn = ()=>{

    const router = useRouter()
    const [isSigningOut, setIsSigningOut] = useState(false)

    const signOut = async () => {
        try {
            setIsSigningOut(true)
            const result = await authClient.signOut()

            if (result.error) {
                toast.error(result.error.message ?? 'Impossible de se déconnecter.')
                return
            }

            forgetDeck()
            router.replace('/login')
            router.refresh()
        } catch {
            toast.error('Impossible de se déconnecter.')
        } finally {
            setIsSigningOut(false)
        }
    }

    return (
        <Button variant="ghost" className="justify-start gap-3" onClick={signOut} disabled={isSigningOut}>
            <LogOut />
            {isSigningOut ? 'Déconnexion...' : 'Se déconnecter'}
        </Button>
    )
}
