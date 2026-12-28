import styles from './Logo.module.css'

/**
 * The logo, a sword in front of an A. There is one drawing, and the theme brings the colors.
 * It is decoration: the product's name stands next to it.
 */
export function Logo() {
  return (
    <svg className={styles.logo} viewBox="0 0 1136 1288" aria-hidden="true">
      {/* The left leg of the A, in two pieces, each with its shaded side */}
      <g className={styles.left}>
        <path d="M472 197V541L392 702L276 594Z" />
        <path d="M250 648L357 785L232 1044L0 1158Z" />
      </g>
      <g className={styles.leftShade}>
        <path d="M472 385V541L392 702L341 654Z" />
        <path d="M307 724L357 785L232 1044L0 1158L173 990Z" />
      </g>

      {/* The right leg mirrors the left one */}
      <g className={styles.right}>
        <path d="M664 197V541L744 702L860 594Z" />
        <path d="M886 648L779 785L904 1044L1136 1158Z" />
      </g>
      <g className={styles.rightShade}>
        <path d="M664 385V541L744 702L795 654Z" />
        <path d="M829 724L779 785L904 1044L1136 1158L963 990Z" />
      </g>

      {/* The whole sword in its shade, then the sides that catch the light */}
      <path
        className={styles.swordShade}
        d="M568 0L620 121V605L682 739L607 882L1035 492L690 921L785 1027L642 976L603 1024V1176L626 1216L568 1288L510 1216L533 1176V1024L494 976L351 1027L446 921L101 492L529 882L454 739L516 605V121Z"
      />
      <g className={styles.sword}>
        <path d="M568 0V921L529 882L454 739L516 605V121Z" />
        <path d="M101 492L529 882L568 921L607 882L1035 492L568 986Z" />
        <path d="M568 1024V1288L510 1216L533 1176V1024Z" />
        <path d="M446 921L468 946L351 1027Z" />
        <path d="M690 921L668 946L785 1027Z" />
      </g>

      {/* The gem, then its lightest and its darkest facet */}
      <path
        className={styles.gemMiddle}
        d="M568 617L629 738L568 846L507 738Z"
      />
      <path className={styles.gem} d="M568 617V738H507Z" />
      <path className={styles.gemShade} d="M568 738H629L568 846Z" />
    </svg>
  )
}
