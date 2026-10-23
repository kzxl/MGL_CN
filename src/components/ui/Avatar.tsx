import { useState } from 'react'

import { cn } from '@/lib/cn'

export type AvatarSize = 'sm' | 'md' | 'lg' | 'xl'

export interface AvatarProps {
  /** URL ảnh đại diện; để trống sẽ hiển thị initials trên placeholder mặc định */
  src?: string
  /** Tên người dùng — sinh initials và dùng cho alt */
  name: string
  size?: AvatarSize
  className?: string
}

const sizeClasses: Record<AvatarSize, string> = {
  sm: 'size-8 text-xs',
  md: 'size-10 text-sm',
  lg: 'size-14 text-base',
  xl: 'size-20 text-xl',
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  const first = parts[0]
  const last = parts[parts.length - 1]
  if (!first || !last) return '?'
  return (first[0] + last[0]).toUpperCase()
}

export function Avatar({ src, name, size = 'md', className }: AvatarProps) {
  const [imageFailed, setImageFailed] = useState(false)
  const showImage = Boolean(src) && !imageFailed

  return (
    <span
      className={cn(
        'relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full',
        'bg-border/60 font-semibold text-navy',
        sizeClasses[size],
        className,
      )}
    >
      {showImage ? (
        <img
          src={src}
          alt={`Ảnh đại diện của ${name}`}
          loading="lazy"
          onError={() => setImageFailed(true)}
          className="size-full object-cover"
        />
      ) : (
        <>
          <img
            src="/assets/brand/avatar-default.webp"
            alt=""
            aria-hidden="true"
            loading="lazy"
            className="size-full object-cover"
          />
          <span aria-hidden="true" className="absolute font-semibold text-navy">
            {getInitials(name)}
          </span>
          <span className="sr-only">{name}</span>
        </>
      )}
    </span>
  )
}
