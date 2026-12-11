import { useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button, Group, Modal, PasswordInput, Text } from '@mantine/core'
import { request } from '../api/client.js'
import { useAuth } from '../context/AuthContext.jsx'

export default function DeleteAccountSection() {
  const { logout } = useAuth()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const openButton = useRef(null)

  function close() {
    if (busy) return
    setOpen(false)
    setPassword('')
    setError('')
  }

  async function confirm(event) {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setError('')
    const result = await request('/api/auth/me', { method: 'DELETE', body: { password } })
    setBusy(false)
    if (!result.ok) {
      setError(result.error || 'Could not delete your account. Please try again.')
      return
    }
    logout()
    navigate('/login', { replace: true })
  }

  return (
    <>
      <button ref={openButton} type="button" className="delete-account-button" onClick={() => setOpen(true)}>
        Delete account
      </button>

      <Modal
        opened={open}
        onClose={close}
        title="Delete your account?"
        centered
        radius="lg"
        padding="lg"
        closeOnEscape={!busy}
        closeOnClickOutside={!busy}
        aria-describedby="delete-account-description"
        returnFocus={false}
        onExitTransitionEnd={() => openButton.current?.focus()}
      >
        <form onSubmit={confirm}>
          <Text id="delete-account-description">
            Your profile, your accessibility needs and all your reservations will be deleted,
            and your seats on upcoming trips will go back to other travelers.
          </Text>

          <PasswordInput
            mt="md"
            label="Enter your password to confirm"
            autoComplete="current-password"
            value={password}
            onChange={event => setPassword(event.currentTarget.value)}
            error={error || undefined}
            required
            data-autofocus
          />

          <Group justify="flex-end" mt="lg">
            <Button variant="default" radius="xl" onClick={close} disabled={busy}>
              Keep my account
            </Button>
            <Button type="submit" color="red.8" radius="xl" loading={busy} disabled={!password}>
              Yes, delete my account
            </Button>
          </Group>
        </form>
      </Modal>
    </>
  )
}
