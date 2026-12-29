import { useStore } from '../store'

export function LoadingScreen() {
  const loading = useStore(s => s.status === 'loading')
  return (
    <div className={loading ? 'loading' : 'loading gone'} role="status">
      {loading && (
        <>
          <h2>Growing the garden</h2>
          <p>30 plants, built leaf by leaf on your device.</p>
        </>
      )}
    </div>
  )
}
