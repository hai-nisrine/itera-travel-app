import { Button, Group, Modal, Text } from '@mantine/core'

export default function CancelReservationDialog({ trip, onKeep, onConfirm, busy, error, onClosed }) {
  return (
    <Modal
      opened={Boolean(trip)}
      onClose={() => { if (!busy) onKeep() }}
      title="Cancel this reservation?"
      centered
      radius="lg"
      padding="lg"
      withCloseButton={false}
      closeOnEscape={!busy}
      closeOnClickOutside={!busy}
      aria-describedby="cancel-reservation-description"
      returnFocus={false}
      onExitTransitionEnd={onClosed}
    >
      {trip && (
        <>
          <Text id="cancel-reservation-description">
            Your reservation for <strong>{trip.title}</strong> will be cancelled.
            {' '}{trip.seats === 1
              ? 'Your seat will become available to other travelers.'
              : `Your ${trip.seats} seats will become available to other travelers.`}
          </Text>

          {error && <Text role="alert" c="red.8" mt="sm">{error}</Text>}

          <Group justify="flex-end" mt="lg">
            <Button data-autofocus variant="default" radius="xl" onClick={onKeep} disabled={busy}>
              Keep reservation
            </Button>
            <Button color="red.8" radius="xl" onClick={onConfirm} loading={busy}>
              Yes, cancel reservation
            </Button>
          </Group>
        </>
      )}
    </Modal>
  )
}
