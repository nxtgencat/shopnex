import { palette } from '@/styles/palette'
import { Link } from '@tanstack/react-router'

// The design's oversized 404: a mesh hero carrying the number, with a single way back. Shared by the catch-all route and
// by any loader that reports a missing record, so an unknown URL and a deleted product look the same.
//
// The `<meta name="robots">` below is rendered by the component because a loader-thrown `notFound()` uses the *root's*
// head, which cannot know it is a 404. React hoists this tag into `<head>` during SSR, so a deleted product is `noindex`
// even though its route never rendered.
export function NotFound() {
  return (
    <>
      <meta name="robots" content="noindex" />
      <title>Not found</title>
      <section className="hero mesh" style={{ '--c': palette.burgundy } as React.CSSProperties}>
        <h1 className="title disp out" style={{ bottom: '42%', fontSize: 'clamp(100px,26vw,380px)' }}>
          404
        </h1>
        <div className="hm" style={{ bottom: '28%' }}>
          <Link className="btn cr mag" to="/">
            Back home
          </Link>
        </div>
      </section>
    </>
  )
}
