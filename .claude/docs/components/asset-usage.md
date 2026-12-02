# 아이콘 · 그래픽 에셋 쓰기

화면·컴포넌트에서 `@/assets/icons`·`@/assets/graphics`를 쓸 때

## 아이콘

```tsx
<HomeIcon className="size-icon-md text-icon-primary" /> // 크기·색 모두 className
```

## 그래픽

Figma의 Asset tile(44·96 타일, 배경 없는 44 영역 포함)은 `AssetTile` 컴포넌트로:

```tsx
<AssetTile tone="ott" />                             // 카테고리 톤: 에셋 자동
<AssetTile tone="brand" asset={WalletColorAsset} />  // brand·mono: 에셋을 넘김
<AssetTile tone="mono-bgx" size="lg" asset={OttMonoAsset} />
```

타일 없이 에셋만 쓸 때:

```tsx
import { WalletColorAsset } from '@/assets/graphics';

<WalletColorAsset className="size-s48" />;
```

- `className`엔 크기만 (`size-*`, `w-*`/`h-*`). `text-*` 색 클래스는 효과 없음
- 크기는 size·spacing 토큰 우선, 없으면 arbitrary(`size-[80px]`). 반복되면 토큰 등록 요청
