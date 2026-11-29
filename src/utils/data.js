//? 3-Tier Responsive Textures:
// - Desktop (>1024px): 4096x4096 Bake + 2048x2048 WebP EnvMap
// - Tablet (768px-1024px): 2048x2048 Bake + 1024x1024 WebP EnvMap
// - Phone (<768px / <=2GB RAM): 1024x1024 Bake + 1024x1024 WebP EnvMap (~60 MB total VRAM for Day+Night combined!)

export const desktopTextures = {
    first: {
        morning: "./textures/Morning/Bake1.webp",
        night: "./textures/Night/Bake1Night.webp",
    },
    second: {
        morning: "./textures/Morning/Bake2.webp",
        night: "./textures/Night/Bake2Night.webp",
    },
    third: {
        morning: "./textures/Morning/Bake3.webp",
        night: "./textures/Night/Bake3Night.webp",
    },
    fourth: {
        morning: "./textures/Morning/Bake4.webp",
        night: "./textures/Night/Bake4Night.webp",
    },
    fifth: {
        morning: "./textures/Morning/Bake5.webp",
        night: "./textures/Night/Bake5Night.webp",
    },
    envmap: {
        morning: "./textures/Morning/EnvMapMorning.webp",
        night: "./textures/Night/EnvMapNight.webp",
    },
};

export const tabletTextures = {
    first: {
        morning: "./textures/Mobile/Morning/Bake1.webp",
        night: "./textures/Mobile/Night/Bake1Night.webp",
    },
    second: {
        morning: "./textures/Mobile/Morning/Bake2.webp",
        night: "./textures/Mobile/Night/Bake2Night.webp",
    },
    third: {
        morning: "./textures/Mobile/Morning/Bake3.webp",
        night: "./textures/Mobile/Night/Bake3Night.webp",
    },
    fourth: {
        morning: "./textures/Mobile/Morning/Bake4.webp",
        night: "./textures/Mobile/Night/Bake4Night.webp",
    },
    fifth: {
        morning: "./textures/Mobile/Morning/Bake5.webp",
        night: "./textures/Mobile/Night/Bake5Night.webp",
    },
    envmap: {
        morning: "./textures/Mobile/Morning/EnvMapMorning.webp",
        night: "./textures/Mobile/Night/EnvMapNight.webp",
    },
};

export const phoneTextures = {
    first: {
        morning: "./textures/Phone/Morning/Bake1.webp",
        night: "./textures/Phone/Night/Bake1Night.webp",
    },
    second: {
        morning: "./textures/Phone/Morning/Bake2.webp",
        night: "./textures/Phone/Night/Bake2Night.webp",
    },
    third: {
        morning: "./textures/Phone/Morning/Bake3.webp",
        night: "./textures/Phone/Night/Bake3Night.webp",
    },
    fourth: {
        morning: "./textures/Phone/Morning/Bake4.webp",
        night: "./textures/Phone/Night/Bake4Night.webp",
    },
    fifth: {
        morning: "./textures/Phone/Morning/Bake5.webp",
        night: "./textures/Phone/Night/Bake5Night.webp",
    },
    envmap: {
        morning: "./textures/Phone/Morning/EnvMapMorning.webp",
        night: "./textures/Phone/Night/EnvMapNight.webp",
    },
};

export default desktopTextures;
