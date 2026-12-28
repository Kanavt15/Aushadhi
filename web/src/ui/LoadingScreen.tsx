import { useStore } from '../store'

export function LoadingScreen() {
  const loading = useStore(s => s.status === 'loading')
  return (
    <div className={loading ? 'loading' : 'loading gone'} role="status">
      {loading && (
        <>
          <h2>Growing the garden</h2>
          <p>Loading the 3D engine…</p>
        </>
      )}
    </div>
  )
}
