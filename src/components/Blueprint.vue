<template>
  <svg viewBox="0 0 480 280" fill="none" aria-hidden="true" class="blueprint">
    <defs>
      <pattern id="iso" width="60" height="34" patternUnits="userSpaceOnUse">
        <path
          d="M0 0 60 34M0 34 60 0"
          stroke="#f6db95"
          stroke-opacity=".15"
          stroke-width=".7"
        />
      </pattern>
      <g id="block" stroke="#edcc77" stroke-linejoin="round">
        <path d="M0 0 60 -34 120 0 60 34Z" fill="#554933" />
        <path d="M0 0V32L60 66V34Z" fill="#342f25" />
        <path d="M60 34V66L120 32V0Z" fill="#191b19" />
      </g>
      <g id="tower" stroke="#e7c271">
        <path d="M0 0V82L30 99V17Z" fill="#463c2b" />
        <path d="M30 17V99L60 82V0Z" fill="#1c1e1d" />
        <path d="M0 0 30 -17 60 0 30 17Z" fill="#655636" />
        <path
          v-for="y in [12, 26, 40, 54, 68]"
          :key="y"
          :d="'M5 ' + y + 'l20 11m10 0 20 -11'"
          opacity=".55"
        />
      </g>
    </defs>
    <rect width="480" height="280" fill="url(#iso)" />
    <g stroke="#9ec8b3" opacity=".33">
      <path
        v-for="i in 11"
        :key="i"
        :d="'M' + (i * 10 - 55) + ' 0q-38 54 39 70t-22 92t20 150'"
      />
    </g>
    <path
      d="M108 158 288 56 438 141 258 243Z"
      stroke="#e6c370"
      stroke-dasharray="6 4"
      fill="#28271f"
    />
    <use href="#block" x="230" y="78" />
    <use href="#block" x="157" y="120" />
    <use href="#tower" x="196" y="37" />
    <use href="#tower" x="259" y="68" />
    <use href="#block" x="268" y="141" />
    <g stroke="#f7d673">
      <path
        d="M226 37V5m-6 18h12M134 150v-37L98 92H52m276 48 61-61h40M199 195l-39 37h-52"
      />
      <circle cx="328" cy="140" r="4" fill="#be9f54" />
      <circle cx="134" cy="150" r="3" />
      <circle cx="199" cy="195" r="3" />
    </g>
    <g fill="#e4ca88" font-family="monospace" font-size="9">
      <text x="52" y="85">X • 128</text>
      <text x="390" y="73">+ 32 m</text>
      <text x="108" y="246">01 / A</text>
    </g>
  </svg>
</template>
