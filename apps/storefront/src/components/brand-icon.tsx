/**
 * The shop's own mark: the flame from the Srishti Artlier logo.
 *
 * Drawn from the logo file (`public/static/brand/srishti-icon.svg`) so the nav carries the real identity rather than a generic
 * icon-pack glyph. It is inline rather than an `<img>` for one reason: it has to take `currentColor`, because the nav inverts to
 * cream over a dark section and an `<img>` cannot follow. The two rose tones of the original become the current colour at two
 * opacities, which keeps the layered petal reading of the artwork.
 *
 * The paths are the logo's own coordinates, viewBox and all; nothing is redrawn or approximated.
 */
export function BrandIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="793.25 167 116.75 180.25"
      role="presentation"
      focusable="false"
      aria-hidden="true"
      fill="currentColor"
    >
      {/* Outer petals (#A7454F in the logo). */}
      <path d="M851.96 314.3C850.2 305.593 847.06 297.148 842.54 289.503C836.16 278.722 829.43 269.664 827.69 256.738C825.77 242.493 829.06 229.043 834.58 216.002C838.58 206.55 843.32 197.424 847.39 187.999C849.48 183.153 850.78 178.01 852.56 173.043C854.06 179.184 855.94 185.228 858.32 191.082C861.57 199.044 865.33 206.779 868.63 214.718C879.38 240.572 878.98 260.739 863.52 284.259C858.46 291.952 854.82 300.549 852.74 309.521C852.38 311.094 852.22 312.707 851.96 314.3Z" />
      <path d="M883.29 215.805C885.39 218.288 887.47 220.773 889.25 223.498C908.94 253.565 912.77 289.524 875.2 306.311C869.16 309.009 863.04 310.363 858.76 315.752C857.63 317.169 856.58 318.642 855.48 320.083C858.73 307.507 860.12 301.339 868.79 289.176C884.13 267.667 888.14 258.158 885.4 231.751C884.85 226.417 884.06 221.112 883.29 215.805Z" />
      <path d="M820.78 215.283C820.55 216.692 820.31 218.099 820.03 219.501C816.73 236.189 814.21 253.029 821.98 269.001C822.89 270.88 823.87 272.727 824.84 274.577C833.03 290.141 842.01 296.672 846.85 314.505C847.27 316.067 847.66 317.638 848.03 319.214C843.61 313.521 842.8 311.594 835.1 308.809C822.12 304.113 809.08 297.365 803.24 284.047C792.52 259.588 805.24 234.271 820.78 215.283Z" />
      {/* The highlight petal (#CA7778 in the logo), held back so the flame keeps its two-tone depth. */}
      <path
        opacity="0.55"
        d="M851.75 332.755C852.04 333.296 852.37 340.867 851.75 341.245C851.75 341.247 851.5 341.25 851.49 341.25C850.56 341.18 851.03 335.55 851.21 334.504C851.35 333.697 851.72 332.708 851.75 332.755Z"
      />
    </svg>
  )
}
