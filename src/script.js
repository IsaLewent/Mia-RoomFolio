//! Vercel Analytics
import { inject } from "@vercel/analytics";
inject();

//! Import Three.js basics
import * as THREE from "three";
import { computeBoundsTree, disposeBoundsTree, acceleratedRaycast } from "three-mesh-bvh";
import { OrbitControls } from "./utils/OrbitControls.js";
import gsap from "gsap";
import { SplitText } from "gsap/SplitText";

//! Import Stats.js
import Stats from "three/examples/jsm/libs/stats.module.js";

//! Import Three.js Loaders
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";

//! Shaders
import holographicVertexShader from "./shaders/holographic/vertexShader.glsl";
import holographicFragmentShader from "./shaders/holographic/fragmentShader.glsl";
import bakedVertexShader from "./shaders/baked/vertexShader.glsl";
import bakedFragmentShader from "./shaders/baked/fragmentShader.glsl";

//! Textures (3-Tier Responsive Sets: Desktop 4K, Tablet 2K, Phone 1K)
import { desktopTextures, tabletTextures, phoneTextures } from "./utils/data.js";

gsap.registerPlugin(SplitText);

//! BVH Raycast Acceleration
THREE.BufferGeometry.prototype.computeBoundsTree = computeBoundsTree;
THREE.BufferGeometry.prototype.disposeBoundsTree = disposeBoundsTree;
THREE.Mesh.prototype.raycast = acceleratedRaycast;

//! Device & Viewport Tier Detection
const isPhoneViewport = window.matchMedia("(max-width: 767px)").matches;
const isTabletViewport = window.matchMedia("(min-width: 768px) and (max-width: 1024px)").matches;
const isTouchPrimary = window.matchMedia("(hover: none) and (pointer: coarse)").matches;
const isVeryLowRam = typeof navigator !== "undefined" && navigator.deviceMemory !== undefined && navigator.deviceMemory <= 2;

const textures =
    isPhoneViewport || isVeryLowRam
        ? phoneTextures
        : isTabletViewport
        ? tabletTextures
        : desktopTextures;
const textureKeys = Object.keys(textures);

/*
 * Sounds (Web Audio API Buffer Engine + Gesture-Safe Background Music)
 */
const bgMusic = new Audio();
bgMusic.src = "./Sounds/CozyLofiMusic.mp3";
bgMusic.preload = "none";
bgMusic.loop = true;
bgMusic.volume = 0.02;

const AudioContextClass = window.AudioContext || window.webkitAudioContext;
let audioCtx = null;
const sfxBuffers = { whoosh: null, blup: null, hover: null };
const sfxRawData = { whoosh: null, blup: null, hover: null };

const sfxPaths = {
    whoosh: "./Sounds/LoadingPageSoundd.mp3",
    blup: "./Sounds/keyboardblupsound.mp3",
    hover: "./Sounds/HoverSound.mp3",
};

Object.entries(sfxPaths).forEach(([name, url]) => {
    fetch(url)
        .then((res) => res.arrayBuffer())
        .then((buf) => {
            sfxRawData[name] = buf;
            if (audioCtx && !sfxBuffers[name]) {
                decodeSfxBuffer(name);
            }
        })
        .catch(() => {});
});

function decodeSfxBuffer(name) {
    const raw = sfxRawData[name];
    if (!audioCtx || !raw || sfxBuffers[name]) return;
    const copy = raw.slice(0);
    audioCtx.decodeAudioData(
        copy,
        (decoded) => {
            sfxBuffers[name] = decoded;
            sfxRawData[name] = null;
        },
        () => {}
    );
}

function ensureAudioUnlocked() {
    if (!AudioContextClass) return;
    if (!audioCtx) {
        audioCtx = new AudioContextClass();
        Object.keys(sfxPaths).forEach(decodeSfxBuffer);
    }
    if (audioCtx.state === "suspended") {
        audioCtx.resume().catch(() => {});
    }
}

function playSfx(name, volume) {
    if (!audioCtx || !sfxBuffers[name]) return;
    if (audioCtx.state === "suspended") {
        audioCtx.resume().catch(() => {});
    }
    const source = audioCtx.createBufferSource();
    const gainNode = audioCtx.createGain();
    source.buffer = sfxBuffers[name];
    gainNode.gain.value = volume;
    source.connect(gainNode);
    gainNode.connect(audioCtx.destination);
    source.start(0);
}

function playWhooshSound() {
    ensureAudioUnlocked();
    playSfx("whoosh", 0.6);
}

function playBlupSound() {
    playSfx("blup", 0.08);
}

function playHoverSound() {
    ensureAudioUnlocked();
    playSfx("hover", 0.5);
}

/*
 * Helper for animating static/semi-static Three.js meshes with frozen matrices
 */
function enableMeshAutoMatrix(mesh) {
    if (mesh) mesh.matrixAutoUpdate = true;
}

function freezeMeshMatrix(mesh) {
    if (mesh) {
        mesh.updateMatrix();
        mesh.matrixAutoUpdate = false;
    }
}

/*
 * Viewport-Safe Offscreen Modal Helpers (Prevents top-edge peek on any screen height!)
 */
function getModalOffscreenY(panelEl) {
    return -(window.innerHeight * 0.5 + panelEl.offsetHeight + 64);
}

/*
 * About & Contact Sections (with lazy SplitText creation & full memory cleanup on close)
 */
const closeButton = document.querySelector(".aboutCloseButton");
const aboutSection = document.querySelector(".aboutSection");
const aboutButton = document.getElementById("aboutButton");
const aboutSectionTopLeft = document.getElementById("aboutSectionTopLeft");
const aboutSectionTopRight = document.getElementById("aboutSectionTopRight");
const aboutSectionBottomLeft = document.getElementById("aboutSectionBottomLeft");
const aboutSectionBottomRight = document.getElementById("aboutSectionBottomRight");

const contactButton = document.getElementById("contactButton");
const contactSection = document.getElementById("contactSection");
const githubButton = document.getElementById("githubLogo");
const instagramButton = document.getElementById("instagramLogo");
const linkedinButton = document.getElementById("linkedinLogo");
const twitterButton = document.getElementById("twitterLogo");
const contactCloseButton = document.getElementById("contactCloseButton");

let isModalOpen = false;
let contactTextSplit = null;

//! About Button Click Event
aboutButton.addEventListener("click", () => {
    if (isModalOpen) return;
    isModalOpen = true;
    controls.enabled = false;
    contactButton.style.pointerEvents = "none";

    gsap.killTweensOf([
        aboutSection,
        aboutSectionTopLeft,
        aboutSectionTopRight,
        aboutSectionBottomLeft,
        aboutSectionBottomRight,
    ]);

    gsap.set(aboutSection, {
        visibility: "visible",
        pointerEvents: "auto",
        xPercent: -50,
        yPercent: -50,
        y: getModalOffscreenY(aboutSection),
    });

    const aboutOpenTl = gsap.timeline();
    aboutOpenTl
        .to(aboutSection, {
            y: 0,
            duration: 1.0,
            ease: "back.inOut(1.8)",
            onStart: () => {
                gsap.delayedCall(0.2, playWhooshSound);
            },
        })
        .fromTo(
            aboutSectionTopLeft,
            { opacity: 0, xPercent: -50 },
            { opacity: 1, xPercent: 0, duration: 0.4, ease: "power2.out" },
            "-=0.2"
        )
        .fromTo(
            aboutSectionTopRight,
            { opacity: 0, xPercent: 50 },
            { opacity: 1, xPercent: 0, duration: 0.4, ease: "power2.out" },
            "<"
        )
        .fromTo(
            aboutSectionBottomLeft,
            { opacity: 0, xPercent: -50 },
            { opacity: 1, xPercent: 0, duration: 0.4, ease: "power2.out" },
            "-=0.1"
        )
        .fromTo(
            aboutSectionBottomRight,
            { opacity: 0, xPercent: 50 },
            { opacity: 1, xPercent: 0, duration: 0.4, ease: "power2.out" },
            "<"
        );
});

//! About Close Button Click Event
closeButton.addEventListener("click", () => {
    if (!isModalOpen) return;
    gsap.set(aboutSection, { pointerEvents: "none" });

    const tl = gsap.timeline({
        onComplete: () => {
            gsap.set(aboutSection, { visibility: "hidden", pointerEvents: "none" });
            gsap.set([aboutSectionTopLeft, aboutSectionTopRight, aboutSectionBottomLeft, aboutSectionBottomRight], {
                clearProps: "transform",
            });
            tl.kill();
            isModalOpen = false;
            controls.enabled = true;
            needsRaycast = true;
            contactButton.style.pointerEvents = "auto";
        },
    });

    tl.to([aboutSectionTopLeft, aboutSectionBottomLeft], {
        opacity: 0,
        xPercent: -50,
        duration: 0.3,
        ease: "power2.in",
    })
        .to(
            [aboutSectionTopRight, aboutSectionBottomRight],
            {
                opacity: 0,
                xPercent: 50,
                duration: 0.3,
                ease: "power2.in",
            },
            "<"
        )
        .to(
            aboutSection,
            {
                y: () => getModalOffscreenY(aboutSection),
                duration: 0.8,
                ease: "back.in(1.2)",
                onStart: () => {
                    gsap.delayedCall(0.2, playWhooshSound);
                },
            },
            "<"
        );
});

//! Contact Button Click Event (creates SplitText lazily only while open)
contactButton.addEventListener("click", () => {
    if (isModalOpen) return;
    isModalOpen = true;
    aboutButton.style.pointerEvents = "none";
    controls.enabled = false;

    if (contactTextSplit) {
        contactTextSplit.revert();
    }
    contactTextSplit = new SplitText("#contactSectionTop", {
        type: "words, chars",
    });

    gsap.set(contactSection, {
        visibility: "visible",
        pointerEvents: "auto",
        xPercent: -50,
        yPercent: -50,
        y: getModalOffscreenY(contactSection),
    });

    const contactTimeline = gsap.timeline({
        defaults: {
            ease: "back.inOut(1.8)",
            duration: 0.6,
        },
    });

    contactTimeline
        .to(contactSection, {
            y: 0,
            duration: 1.0,
            onStart: () => {
                gsap.delayedCall(0.2, playWhooshSound);
            },
        })
        .fromTo(
            contactTextSplit.chars,
            { opacity: 0, y: -20 },
            {
                opacity: 1,
                y: 0,
                stagger: { each: 0.02, from: "start" },
            },
            "-=0.3"
        )
        .fromTo(
            [githubButton, instagramButton, linkedinButton, twitterButton],
            { opacity: 0, y: 20 },
            {
                opacity: 1,
                y: 0,
                ease: "power2.out",
                stagger: 0.1,
            },
            "-=0.1"
        );
});

//! Contact Close Button Click Event (reverts & frees SplitText DOM wrappers once closed!)
contactCloseButton.addEventListener("click", () => {
    if (!isModalOpen) return;
    gsap.set(contactSection, { pointerEvents: "none" });

    const chars = contactTextSplit ? contactTextSplit.chars : [];
    const contactCloseTimeline = gsap.timeline({
        defaults: {
            ease: "back.inOut(1.8)",
            duration: 0.6,
        },
        onComplete: () => {
            if (contactTextSplit) {
                contactTextSplit.revert();
                contactTextSplit = null;
            }
            gsap.set(contactSection, { visibility: "hidden", pointerEvents: "none" });
            gsap.set([githubButton, instagramButton, linkedinButton, twitterButton], {
                clearProps: "transform",
            });
            contactCloseTimeline.kill();
            isModalOpen = false;
            controls.enabled = true;
            needsRaycast = true;
            aboutButton.style.pointerEvents = "auto";
        },
    });

    contactCloseTimeline
        .to(
            [githubButton, instagramButton, linkedinButton, twitterButton],
            {
                opacity: 0,
                y: 20,
                stagger: { each: 0.1, from: "end" },
            },
            "-=0.1"
        )
        .to(
            chars,
            {
                opacity: 0,
                y: -20,
                stagger: { each: 0.02, from: "end" },
            },
            "<"
        )
        .to(
            contactSection,
            {
                y: () => getModalOffscreenY(contactSection),
                duration: 1.0,
                onStart: () => {
                    gsap.delayedCall(0.2, playWhooshSound);
                },
            },
            "-=0.3"
        );
});

/*
 * Sound Button (uses CSS class instead of inline px so responsive media queries always apply)
 */
const soundButton = document.getElementById("soundButton");

function setSoundButtonState(isPlaying) {
    if (isPlaying) {
        soundButton.classList.add("sound-off-text");
        soundButton.textContent = "Sound Off";
    } else {
        soundButton.classList.remove("sound-off-text");
        soundButton.textContent = "Sound On";
    }
}

soundButton.addEventListener("click", () => {
    ensureAudioUnlocked();
    if (bgMusic.paused) {
        bgMusic.play().catch((error) => {
            console.error("Error playing background music:", error);
        });
        setSoundButtonState(true);
    } else {
        bgMusic.pause();
        setSoundButtonState(false);
    }
});

/*
 * Fps / MS / MB Stats
 */
const stats = Stats();
stats.showPanel(0);
document.body.appendChild(stats.dom);

stats.dom.style.position = "fixed";
stats.dom.style.top = "50%";
stats.dom.style.left = "auto";
stats.dom.style.right = "0px";
stats.dom.style.zIndex = "500";
stats.dom.style.touchAction = "manipulation";

/**
 ** Canvas, Scene, Camera, Renderer
 */
const canvas = document.querySelector("#experience canvas.webgl");
const scene = new THREE.Scene();

const sizes = {
    width: window.innerWidth,
    height: window.innerHeight,
};

const BASE_CAMERA_POS = new THREE.Vector3(-1.6684164356179783, 1.8450633594387291, 2.494341334167269);
const BASE_TARGET_POS = new THREE.Vector3(-0.12779923809391466, 0.6983715139496336, 0.17216488665852941);
const BASE_OFFSET_DIR = new THREE.Vector3().subVectors(BASE_CAMERA_POS, BASE_TARGET_POS);

const camera = new THREE.PerspectiveCamera(75, sizes.width / sizes.height, 0.1, 1000);
camera.position.copy(BASE_CAMERA_POS);
scene.add(camera);

const renderer = new THREE.WebGLRenderer({
    canvas: canvas,
    antialias: !isPhoneViewport,
    powerPreference: "high-performance",
    stencil: false,
});
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.setSize(sizes.width, sizes.height);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

//? Setup The Controls
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = isTouchPrimary ? 0.05 : 0.01;
controls.rotateSpeed = isTouchPrimary ? 0.75 : 1.0;
controls.zoomSpeed = isTouchPrimary ? 0.85 : 0.4;
controls.panSpeed = isTouchPrimary ? 0.75 : 1.0;

controls.minPolarAngle = -Math.PI / 2;
controls.maxPolarAngle = Math.PI / 2;

controls.minAzimuthAngle = -Math.PI / 2;
controls.maxAzimuthAngle = 0;

controls.minDistance = 1;
controls.maxDistance = 4;
controls.target.copy(BASE_TARGET_POS);

// Frame the room cleanly on narrow portrait screens (phones/tablets) while keeping desktop 100% identical
function getPortraitScale() {
    const aspect = sizes.width / Math.max(sizes.height, 1);
    return aspect < 1.0 ? THREE.MathUtils.clamp(1.0 / Math.pow(aspect, 0.42), 1.0, 1.42) : 1.0;
}

function applyResponsiveCameraBounds(isInitialSetup = false) {
    const scale = getPortraitScale();
    controls.maxDistance = 4 * scale;
    if (isInitialSetup) {
        if (scale > 1.0) {
            camera.position.copy(BASE_TARGET_POS).addScaledVector(BASE_OFFSET_DIR, scale);
        } else {
            camera.position.copy(BASE_CAMERA_POS);
        }
        controls.update();
    }
}
applyResponsiveCameraBounds(true);

/**
 ** Loaders & Off-Main-Thread Zero-Freeze Texture Pipeline
 */
const manager = new THREE.LoadingManager();
const dracoLoader = new DRACOLoader(manager);
dracoLoader.setDecoderPath("/draco/");
const gltfLoader = new GLTFLoader(manager);
gltfLoader.setDRACOLoader(dracoLoader);

const fallbackTextureLoader = new THREE.TextureLoader();

// Detect whether off-main-thread createImageBitmap(blob, options) is supported (Chromium/Firefox/Modern Safari)
let supportsWorkerImageBitmapPromise = null;
function checkWorkerImageBitmapSupport() {
    if (supportsWorkerImageBitmapPromise) return supportsWorkerImageBitmapPromise;
    if (typeof createImageBitmap !== "function") {
        supportsWorkerImageBitmapPromise = Promise.resolve(false);
        return supportsWorkerImageBitmapPromise;
    }
    const tinyPng = new Uint8Array([
        137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82, 0, 0, 0, 1, 0, 0, 0, 1, 8, 6, 0, 0, 0, 31, 21,
        196, 137, 0, 0, 0, 10, 73, 68, 65, 84, 120, 156, 99, 0, 1, 0, 0, 5, 0, 1, 13, 10, 45, 180, 0, 0, 0, 0, 73, 69,
        78, 68, 174, 66, 96, 130,
    ]);
    const blob = new Blob([tinyPng], { type: "image/png" });
    supportsWorkerImageBitmapPromise = createImageBitmap(blob, {
        imageOrientation: "none",
        premultiplyAlpha: "none",
        colorSpaceConversion: "none",
    })
        .then((bmp) => {
            bmp.close();
            return true;
        })
        .catch(() => false);
    return supportsWorkerImageBitmapPromise;
}

function configureBakedTexture(tex, key) {
    tex.flipY = false;
    tex.colorSpace = THREE.SRGBColorSpace;
    if (key === "envmap") {
        tex.generateMipmaps = false;
        tex.minFilter = THREE.LinearFilter;
        tex.magFilter = THREE.LinearFilter;
    }
    // Free CPU-side ImageBitmap / HTMLImageElement memory immediately once WebGL finishes uploading to GPU!
    tex.onUpdate = (uploadedTex) => {
        const data = uploadedTex.source?.data;
        if (data) {
            const width = data.naturalWidth || data.width || 1;
            const height = data.naturalHeight || data.height || 1;
            if (typeof data.close === "function") {
                data.close();
            }
            uploadedTex.source.data = { width, height };
        }
        uploadedTex.onUpdate = null;
    };
    return tex;
}

async function loadBakedTextureAsync(url, key, trackInManager = false) {
    if (trackInManager) manager.itemStart(url);
    try {
        const useBitmap = await checkWorkerImageBitmapSupport();
        if (useBitmap) {
            const response = await fetch(url);
            const blob = await response.blob();
            const bitmap = await createImageBitmap(blob, {
                imageOrientation: "none",
                premultiplyAlpha: "none",
                colorSpaceConversion: "none",
            });
            const tex = new THREE.Texture(bitmap);
            configureBakedTexture(tex, key);
            tex.needsUpdate = true;
            renderer.initTexture(tex);
            if (trackInManager) manager.itemEnd(url);
            return tex;
        } else {
            return await new Promise((resolve, reject) => {
                fallbackTextureLoader.load(
                    url,
                    (tex) => {
                        configureBakedTexture(tex, key);
                        renderer.initTexture(tex);
                        if (trackInManager) manager.itemEnd(url);
                        resolve(tex);
                    },
                    undefined,
                    (err) => {
                        if (trackInManager) manager.itemError(url);
                        reject(err);
                    }
                );
            });
        }
    } catch (err) {
        if (trackInManager) manager.itemError(url);
        throw err;
    }
}

/*
 * Smooth GPU Day/Night Crossfade Materials (6 Shared ShaderMaterials — 0ms Toggle, 0 Freeze!)
 */
const placeholderTex = new THREE.DataTexture(new Uint8Array([30, 15, 45, 255]), 1, 1);
placeholderTex.colorSpace = THREE.SRGBColorSpace;
placeholderTex.needsUpdate = true;

const dayNightMixUniform = new THREE.Uniform(0.0);
const bakedMaterials = {};
const loaderTextures = {
    morning: {},
    night: {},
};

textureKeys.forEach((key) => {
    bakedMaterials[key] = new THREE.ShaderMaterial({
        vertexShader: bakedVertexShader,
        fragmentShader: bakedFragmentShader,
        uniforms: {
            uMorningMap: new THREE.Uniform(placeholderTex),
            uNightMap: new THREE.Uniform(placeholderTex),
            uMix: dayNightMixUniform,
        },
    });
});

// 1) Load Morning textures during loading screen (worker-decoded, pre-uploaded to GPU)
const morningLoadPromises = textureKeys.map((key) =>
    loadBakedTextureAsync(textures[key].morning, key, true).then((tex) => {
        loaderTextures.morning[key] = tex;
        bakedMaterials[key].uniforms.uMorningMap.value = tex;
        // Also use morning texture as fallback in uNightMap until Night finishes background pre-upload
        if (bakedMaterials[key].uniforms.uNightMap.value === placeholderTex) {
            bakedMaterials[key].uniforms.uNightMap.value = tex;
        }
    })
);

// 2) Stagger-load & pre-upload Night textures in background right after Morning finishes (behind loading/intro screen!)
let nightTexturesReady = false;
let nightPreloadPromise = null;

function preloadNightTexturesSmoothly() {
    if (nightPreloadPromise) return nightPreloadPromise;
    nightPreloadPromise = (async () => {
        for (let i = 0; i < textureKeys.length; i++) {
            const key = textureKeys[i];
            if (!loaderTextures.night[key]) {
                try {
                    const tex = await loadBakedTextureAsync(textures[key].night, key, false);
                    loaderTextures.night[key] = tex;
                    bakedMaterials[key].uniforms.uNightMap.value = tex;
                } catch (e) {
                    console.error("Failed loading night texture:", key, e);
                }
                // Yield ~120ms between uploads so frame rate never stutters even by 1ms
                await new Promise((r) => setTimeout(r, 120));
            }
        }
        nightTexturesReady = true;
    })();
    return nightPreloadPromise;
}

Promise.all(morningLoadPromises).then(() => {
    preloadNightTexturesSmoothly();
});

//? Mouse, Touch Tap Tracking & Raycaster
const mouse = new THREE.Vector2(-10, -10);
const raycaster = new THREE.Raycaster();

let hasMousePointer = !isTouchPrimary;
let needsRaycast = false;
let isExperienceEntered = false;

window.addEventListener(
    "mousemove",
    (e) => {
        mouse.x = (e.clientX / sizes.width) * 2 - 1;
        mouse.y = -(e.clientY / sizes.height) * 2 + 1;
        hasMousePointer = true;
        needsRaycast = true;
    },
    { passive: true }
);

controls.addEventListener("change", () => {
    if (hasMousePointer) {
        needsRaycast = true;
    }
});

//? Arrays and Objects
let jettKnife = [];
let junkFood2 = [];
let juice2 = [];
let pringles2 = [];
let hologramBall = [];
let pokeball2 = [];
let pokeball1 = [];
let switchConsole = [];
let jettPhoto = [];
let portfolio = [];
let toothlesPhoto = [];
let twitchPhoto = [];
let plant = [];
let pencil = [];
let tinyCuteCat = [];
let bigCuteCat = [];
let rubikCube = [];
let bigFanBlades = [];
let smallFanBlades = [];
let hoverableObjects = [];
let allHoverableObjects = [];
let keyboardKeys = [];
let chair = null;

/*
 * Other Scene Materials
 */
const hologarphicMaterial = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    vertexShader: holographicVertexShader,
    fragmentShader: holographicFragmentShader,
    uniforms: {
        uTime: new THREE.Uniform(0),
        uColor: new THREE.Uniform(new THREE.Color("#ff00ff")),
    },
});

function createMonitorVideo(src) {
    const video = document.createElement("video");
    video.src = src;
    video.loop = true;
    video.muted = true;
    video.defaultMuted = true;
    video.playsInline = true;
    video.setAttribute("playsinline", "");
    video.setAttribute("webkit-playsinline", "");
    video.preload = "metadata";
    return video;
}

const firstMonitorVideo = createMonitorVideo("./Videos/FirstMonitorVideo.mp4");
const firstVideoTexture = new THREE.VideoTexture(firstMonitorVideo);
firstVideoTexture.flipY = false;
firstVideoTexture.colorSpace = THREE.SRGBColorSpace;
firstVideoTexture.generateMipmaps = false;
const firstMonitorMaterial = new THREE.MeshBasicMaterial({ map: firstVideoTexture });

const secondMonitorVideo = createMonitorVideo("./Videos/StardewValley.mp4");
const secondVideoTexture = new THREE.VideoTexture(secondMonitorVideo);
secondVideoTexture.flipY = false;
secondVideoTexture.colorSpace = THREE.SRGBColorSpace;
secondVideoTexture.generateMipmaps = false;
const secondMonitorMaterial = new THREE.MeshBasicMaterial({ map: secondVideoTexture });

const pcGlassMaterial = new THREE.MeshBasicMaterial({
    color: 0x000000,
    transparent: true,
    opacity: 0.4,
    depthWrite: false,
    side: THREE.FrontSide,
});

/*
 * Theme Toggle UI & Smooth Shader Day/Night Transition
 */
const themeToggleBtn = document.getElementById("themeToggle");
const toggleHandle = document.getElementById("toggleHandle");
const iconSun = document.getElementById("iconSun");
const iconMoon = document.getElementById("iconMoon");

const DAY_HOLOGRAM_COLOR = new THREE.Color("#ff00ff");
const NIGHT_HOLOGRAM_COLOR = new THREE.Color("#0b2089");

let isNight = false;
gsap.set(iconMoon, { opacity: 0, scale: 0.5, rotation: -90 });

function getToggleTravelX() {
    const style = window.getComputedStyle(themeToggleBtn);
    const padLeft = parseFloat(style.paddingLeft) || 0;
    const padRight = parseFloat(style.paddingRight) || 0;
    return Math.max(0, themeToggleBtn.clientWidth - toggleHandle.offsetWidth - padLeft - padRight);
}

const playToggleAnimation = () => {
    isNight = !isNight;

    const tl = gsap.timeline({ defaults: { duration: 0.55, ease: "back.out(1.2)", overwrite: "auto" } });

    if (isNight) {
        tl.to(toggleHandle, { x: getToggleTravelX(), backgroundColor: "#3b82f6" })
            .to(themeToggleBtn, { backgroundColor: "#1e293b" }, "<")
            .to(iconSun, { opacity: 0, scale: 0.5, rotation: 90, duration: 0.3 }, "<")
            .to(iconMoon, { opacity: 1, scale: 1, rotation: 0, duration: 0.4 }, "<0.1");
    } else {
        tl.to(toggleHandle, { x: 0, backgroundColor: "#E5B8D9" })
            .to(themeToggleBtn, { backgroundColor: "#ff0fff" }, "<")
            .to(iconMoon, { opacity: 0, scale: 0.5, rotation: -90, duration: 0.3 }, "<")
            .to(iconSun, { opacity: 1, scale: 1, rotation: 0, duration: 0.4 }, "<0.1");
    }
};

themeToggleBtn.addEventListener("click", () => {
    playToggleAnimation();

    const targetMix = isNight ? 1.0 : 0.0;
    const targetHolo = isNight ? NIGHT_HOLOGRAM_COLOR : DAY_HOLOGRAM_COLOR;

    const runSmoothShaderFade = () => {
        gsap.to(dayNightMixUniform, {
            value: targetMix,
            duration: 1.05,
            ease: "sine.inOut",
            overwrite: "auto",
        });
        gsap.to(hologarphicMaterial.uniforms.uColor.value, {
            r: targetHolo.r,
            g: targetHolo.g,
            b: targetHolo.b,
            duration: 1.05,
            ease: "sine.inOut",
            overwrite: "auto",
        });
    };

    if (isNight && !nightTexturesReady) {
        preloadNightTexturesSmoothly().then(runSmoothShaderFade);
    } else {
        runSmoothShaderFade();
    }
});

// Dedicated Jett Knife rotation state so loading-screen elapsed time never winds up 40+ radians
// and GSAP intro/click spins never fight the per-frame idle rotation!
let knifeIdleAngle = 0;
const knifeAnimState = {
    introSpin: 0,
    clickSpin: 0,
    idleWeight: 0,
};

//! Keyboard Keys Animation (Original feel & timing preserved)
const keyboardKeyAnimation = (keys, playSound) => {
    keys.forEach((key, index) => {
        const generalDelay = 0.1;
        const delay = generalDelay + index * 0.05;

        const tl = gsap.timeline({
            delay: delay,
            defaults: {
                ease: "back.out(2.0)",
                duration: 0.5,
            },
            onComplete: () => {
                tl.kill();
            },
        });

        tl.to(key.scale, {
            x: 1,
            y: 1,
            z: 1,
            onStart: () => {
                if (playSound) playBlupSound();
            },
        }).to(key.position, {
            y: key.userData.defaultYPosition.y + 0.01,
        });
    });
};

//! Landing Animation (Original object animations preserved; Jett knife given a controlled non-accumulating spin burst!)
const landingAnimation = () => {
    const group1Meshes = [
        rubikCube[0],
        junkFood2[0],
        juice2[0],
        pringles2[0],
        hologramBall[0],
        pokeball2[0],
        pokeball1[0],
        switchConsole[0],
    ].filter(Boolean);

    const group2Meshes = [
        bigCuteCat[0],
        tinyCuteCat[0],
        pencil[0],
        plant[0],
        twitchPhoto[0],
        toothlesPhoto[0],
        portfolio[0],
        jettPhoto[0],
    ].filter(Boolean);

    enableMeshAutoMatrix(hologramBall[0]);

    const t1 = gsap.timeline({
        defaults: {
            ease: "back.inOut(1.8)",
            duration: 0.6,
        },
        onComplete: () => {
            freezeMeshMatrix(hologramBall[0]);
            t1.kill();
        },
    });
    t1.delay(0.4);

    const t2 = gsap.timeline({
        defaults: {
            ease: "back.inOut(1.8)",
            duration: 0.6,
        },
        onComplete: () => {
            t2.kill();
        },
    });
    t2.delay(0.4);

    if (jettKnife[0]) {
        knifeIdleAngle = 0;
        // Controlled ~2.25-turn energetic burst (no longer accumulates 40+ radians while waiting on loading screen!)
        knifeAnimState.introSpin = -Math.PI * 4.5;
        knifeAnimState.idleWeight = 0;
    }

    t1.to(rubikCube[0].scale, { x: 1, y: 1, z: 1 }, "-=0.4")
        .to(junkFood2[0].scale, { x: 1, y: 1, z: 1 }, "-=0.4")
        .to(juice2[0].scale, { x: 1, y: 1, z: 1 }, "-=0.4")
        .to(pringles2[0].scale, { x: 1, y: 1, z: 1 }, "-=0.4")
        .to(hologramBall[0].scale, { x: 1, y: 1, z: 1 }, "-=0.4")
        .to(pokeball2[0].scale, { x: 1, y: 1, z: 1 }, "-=0.4")
        .to(pokeball1[0].scale, { x: 1, y: 1, z: 1 }, "-=0.4")
        .to(jettKnife[0].scale, { x: 1, y: 1, z: 1, ease: "back.out(1.6)", duration: 0.55 }, "<")
        .to(
            knifeAnimState,
            {
                introSpin: 0,
                duration: 0.95,
                ease: "power3.out",
            },
            "<"
        )
        .to(
            knifeAnimState,
            {
                idleWeight: 1,
                duration: 0.7,
                ease: "sine.inOut",
            },
            "-=0.55"
        )
        .to(switchConsole[0].scale, { x: 1, y: 1, z: 1 }, "-=0.60");

    t2.to(bigCuteCat[0].scale, { x: 1, y: 1, z: 1 }, "-=0.4")
        .to(tinyCuteCat[0].scale, { x: 1, y: 1, z: 1 }, "-=0.4")
        .to(pencil[0].scale, { x: 1, y: 1, z: 1 }, "-=0.4")
        .to(plant[0].scale, { x: 1, y: 1, z: 1 }, "-=0.4")
        .to(twitchPhoto[0].scale, { x: 1, y: 1, z: 1 }, "-=0.4")
        .to(toothlesPhoto[0].scale, { x: 1, y: 1, z: 1 }, "-=0.45")
        .to(portfolio[0].scale, { x: 1, y: 1, z: 1 }, "-=0.45")
        .to(jettPhoto[0].scale, { x: 1, y: 1, z: 1 }, "-=0.45");
};

/**
 ** Load Model
 */
gltfLoader.load("./models/BakeFileV5.glb", (gltf) => {
    const freeCpuArray = function () {
        this.array = null;
    };

    gltf.scene.traverse((child) => {
        if (!child.isMesh) return;

        const childName = child.name.toLowerCase();
        let isContinuousAnimator = false;

        if (!childName.includes("hologrampokeball") && child.geometry.attributes.normal) {
            child.geometry.deleteAttribute("normal");
        }

        if (childName.includes("hologrampokeball")) {
            child.scale.set(0, 0, 0);
            hologramBall.push(child);
            child.material = hologarphicMaterial;
        } else if (childName.includes("monitor")) {
            child.material = childName === "mainmonitor" ? firstMonitorMaterial : secondMonitorMaterial;
        } else if (childName.includes("pcglass")) {
            child.material = pcGlassMaterial;
        } else if (childName.includes("bigblade")) {
            bigFanBlades.push(child);
            isContinuousAnimator = true;
        } else if (childName.includes("fanblade")) {
            smallFanBlades.push(child);
            isContinuousAnimator = true;
        } else if (childName.includes("chair")) {
            chair = child;
            isContinuousAnimator = true;
        } else if (childName.includes("knife")) {
            child.scale.set(0, 0, 0);
            jettKnife.push(child);
            isContinuousAnimator = true;
        } else if (childName.includes("rubiccube")) {
            child.scale.set(0, 0, 0);
            rubikCube.push(child);
        } else if (childName.includes("junkfood2")) {
            child.scale.set(0, 0, 0);
            junkFood2.push(child);
        } else if (childName.includes("juice2")) {
            child.scale.set(0, 0, 0);
            juice2.push(child);
        } else if (childName.includes("pringles2")) {
            child.scale.set(0, 0, 0);
            pringles2.push(child);
        } else if (childName.includes("pokeball2")) {
            child.scale.set(0, 0, 0);
            pokeball2.push(child);
        } else if (childName.includes("pokeball1")) {
            child.scale.set(0, 0, 0);
            pokeball1.push(child);
        } else if (childName.includes("switchconsole")) {
            child.scale.set(0, 0, 0);
            switchConsole.push(child);
        } else if (childName.includes("jettphoto")) {
            child.scale.set(0, 0, 0);
            jettPhoto.push(child);
        } else if (childName.includes("portfoliotext")) {
            child.scale.set(0, 0, 0);
            portfolio.push(child);
        } else if (childName.includes("toothlesphoto")) {
            child.scale.set(0, 0, 0);
            toothlesPhoto.push(child);
        } else if (childName.includes("twitchlogo")) {
            child.scale.set(0, 0, 0);
            twitchPhoto.push(child);
        } else if (childName.includes("plant")) {
            child.scale.set(0, 0, 0);
            plant.push(child);
        } else if (childName.includes("pencil")) {
            child.scale.set(0, 0, 0);
            pencil.push(child);
        } else if (childName.includes("tinycutecat")) {
            child.scale.set(0, 0, 0);
            tinyCuteCat.push(child);
        } else if (childName.includes("bigcutecat")) {
            child.scale.set(0, 0, 0);
            bigCuteCat.push(child);
        } else if (childName.includes("key")) {
            child.userData.defaultYPosition = { y: child.position.y };
            child.scale.set(0, 0, 0);
            child.position.y += 0.15;
            keyboardKeys.push(child);
        }

        const isRaycastTarget = childName.includes("raycaster") || childName.includes("knife");
        if (childName.includes("raycaster")) {
            hoverableObjects.push(child);
        }

        if (!isRaycastTarget && child.geometry) {
            child.geometry.computeBoundingSphere();
            Object.values(child.geometry.attributes).forEach((attr) => {
                if (attr && typeof attr.onUpload === "function") {
                    attr.onUpload(freeCpuArray);
                }
            });
            if (child.geometry.index && typeof child.geometry.index.onUpload === "function") {
                child.geometry.index.onUpload(freeCpuArray);
            }
        }

        for (let i = 0; i < textureKeys.length; i++) {
            const key = textureKeys[i];
            if (childName.includes(key)) {
                child.material = bakedMaterials[key];
                break;
            }
        }

        // Freeze matrices ONLY on non-interactive static room structure meshes so hoverable objects always animate freely
        if (!isContinuousAnimator && !isRaycastTarget && !childName.includes("hologrampokeball")) {
            freezeMeshMatrix(child);
        }
    });

    gltf.scene.scale.set(1, 1, 1);
    gltf.scene.updateMatrix();
    gltf.scene.matrixAutoUpdate = false;
    scene.add(gltf.scene);

    allHoverableObjects = [...hoverableObjects, ...jettKnife];

    allHoverableObjects.forEach((mesh) => {
        const vertCount = mesh.geometry?.attributes?.position?.count || 0;
        if (mesh.geometry && !mesh.geometry.boundsTree && vertCount >= 1800) {
            mesh.geometry.computeBoundsTree({ maxLeafTris: 12 });
        }
    });

    keyboardKeys.sort((a, b) => {
        const numA = parseInt(a.name.replace(/\D/g, ""), 10);
        const numB = parseInt(b.name.replace(/\D/g, ""), 10);
        return numA - numB;
    });

    dracoLoader.dispose();
    renderer.compile(scene, camera);
});

/*
 * Tap vs Orbit-Drag Discrimination on Canvas (Prevents accidental clicks while orbiting on touch screens!)
 */
let pointerDownX = 0;
let pointerDownY = 0;
let activeTapPointerId = null;

canvas.addEventListener(
    "pointerdown",
    (e) => {
        activeTapPointerId = e.pointerId;
        pointerDownX = e.clientX;
        pointerDownY = e.clientY;
    },
    { passive: true }
);

canvas.addEventListener(
    "pointerup",
    (e) => {
        if (!isExperienceEntered || !controls.enabled || e.pointerId !== activeTapPointerId) return;
        activeTapPointerId = null;

        // Ignore if user dragged camera (> 8px movement)
        const dist = Math.hypot(e.clientX - pointerDownX, e.clientY - pointerDownY);
        if (dist > 8) return;

        mouse.x = (e.clientX / sizes.width) * 2 - 1;
        mouse.y = -(e.clientY / sizes.height) * 2 + 1;
        raycaster.setFromCamera(mouse, camera);

        const targets = e.pointerType === "touch" ? allHoverableObjects : jettKnife;
        const intersects = raycaster.intersectObjects(targets, false);

        if (intersects.length > 0) {
            const target = intersects[0].object;
            if (target.name.toLowerCase().includes("knife")) {
                gsap.to(knifeAnimState, {
                    ease: "power2.inOut",
                    duration: 1.1,
                    clickSpin: knifeAnimState.clickSpin + Math.PI * 2,
                });
            } else if (e.pointerType === "touch") {
                // Cute responsive tap bounce on touch screens!
                enableMeshAutoMatrix(target);
                gsap.timeline({
                    overwrite: "auto",
                    onComplete: () => freezeMeshMatrix(target),
                })
                    .to(target.scale, { x: 1.3, y: 1.3, z: 1.3, duration: 0.25, ease: "power2.out" })
                    .to(target.scale, { x: 1, y: 1, z: 1, duration: 0.45, ease: "bounce.out" });
            }
        }
    },
    { passive: true }
);

//? Clock & Visibility
const timer = new THREE.Timer();
timer.connect(document);

let isDocumentHidden = document.hidden;
document.addEventListener("visibilitychange", () => {
    isDocumentHidden = document.hidden;
    if (isDocumentHidden) {
        firstMonitorVideo.pause();
        secondMonitorVideo.pause();
    } else if (isExperienceEntered) {
        firstMonitorVideo.play().catch(() => {});
        secondMonitorVideo.play().catch(() => {});
    }
});

//? Hovered Object (Original hover bounce settings preserved + BVH/dirty-check optimized!)
let currentHovered = null;

//? Animate
const tick = () => {
    window.requestAnimationFrame(tick);

    if (isDocumentHidden) return;

    stats.begin();

    controls.update();

    timer.update();
    const elapsedTime = timer.getElapsed();
    const deltaTime = timer.getDelta();

    hologarphicMaterial.uniforms.uTime.value = elapsedTime;

    if (hasMousePointer && controls.enabled && allHoverableObjects.length > 0) {
        let targetsToTest = null;

        if (needsRaycast) {
            targetsToTest = allHoverableObjects;
            needsRaycast = false;
        } else if (currentHovered === null || currentHovered === jettKnife[0]) {
            // Keep checking floating Jett knife even when mouse is parked so its hover always responds
            targetsToTest = jettKnife;
        }

        if (targetsToTest) {
            raycaster.setFromCamera(mouse, camera);
            const intersects = raycaster.intersectObjects(targetsToTest, false);

            if (intersects.length > 0) {
                const target = intersects[0].object;

                if (currentHovered !== target) {
                    if (currentHovered) {
                        gsap.to(currentHovered.scale, {
                            x: 1,
                            y: 1,
                            z: 1,
                            duration: 0.5,
                            ease: "bounce.out",
                            overwrite: "auto",
                        });
                    }
                    currentHovered = target;

                    if (!currentHovered.name.toLowerCase().includes("knife")) {
                        gsap.to(currentHovered.scale, {
                            x: 1.3,
                            y: 1.3,
                            z: 1.3,
                            duration: 0.5,
                            ease: "bounce.out",
                            overwrite: "auto",
                        });
                    }
                    canvas.style.cursor = "pointer";
                }
            } else if (targetsToTest === allHoverableObjects || currentHovered === jettKnife[0]) {
                if (currentHovered) {
                    gsap.to(currentHovered.scale, {
                        x: 1,
                        y: 1,
                        z: 1,
                        duration: 0.5,
                        ease: "bounce.out",
                        overwrite: "auto",
                    });

                    currentHovered = null;
                    canvas.style.cursor = "default";
                }
            }
        }
    }

    if (jettKnife.length > 0 && bigFanBlades.length > 0 && smallFanBlades.length > 0) {
        const baseY = 1.9;
        const idleW = knifeAnimState.idleWeight;
        const sinBurst = Math.sin(elapsedTime * 0.8);
        const sinBurst2 = sinBurst * sinBurst;
        const sinBurst4 = sinBurst2 * sinBurst2;
        const sinBurst12 = sinBurst4 * sinBurst4 * sinBurst4;

        const currentRotationSpeed = 1.0 + sinBurst12 * 11.0;
        knifeIdleAngle += deltaTime * currentRotationSpeed * idleW;
        jettKnife[0].rotation.y = Math.PI * 1.5 + knifeIdleAngle + knifeAnimState.introSpin + knifeAnimState.clickSpin;

        const hoverBase = Math.sin(elapsedTime * 2.0) * 0.1;
        const hoverSecondary = Math.sin(elapsedTime * 0.73) * 0.08;
        const avarageHover = (hoverBase + hoverSecondary) * 0.09 + 0.09;
        const burstLift = sinBurst12 * 0.09 * idleW;
        jettKnife[0].position.y = baseY + (avarageHover + burstLift) * idleW;

        const fanDelta = deltaTime * Math.PI * 1.5;
        for (let i = 0; i < bigFanBlades.length; i++) {
            bigFanBlades[i].rotation.y -= fanDelta;
        }
        for (let i = 0; i < smallFanBlades.length; i++) {
            smallFanBlades[i].rotation.x += fanDelta;
        }

        if (chair) {
            chair.rotation.y = -Math.sin(elapsedTime * 0.3) * (Math.PI / 4);
        }
    }

    renderer.render(scene, camera);

    stats.end();
};
tick();

/*
 * Loading Page & Touch-Optimized UI Button Feedback
 */
let loadingText = document.getElementById("loadingText");
let enterButton = document.getElementById("enterButton");
let withoutEnterButton = document.getElementById("withoutEnterButton");
let loadingPage = document.querySelector(".loadingPage");

function bindInteractiveButton(button, withHoverSound) {
    if (!button) return;

    button.addEventListener("pointerenter", (e) => {
        if (e.pointerType !== "mouse") return;
        if (withHoverSound) playHoverSound();
        gsap.to(button, {
            scale: 1.15,
            duration: 0.3,
            ease: "back.out(2)",
            overwrite: "auto",
        });
    });

    button.addEventListener("pointerleave", (e) => {
        if (e.pointerType !== "mouse") return;
        gsap.to(button, {
            scale: 1,
            duration: 0.3,
            ease: "back.out(2)",
            overwrite: "auto",
        });
    });

    button.addEventListener("pointerdown", (e) => {
        if (e.pointerType !== "mouse" && withHoverSound) {
            playHoverSound();
        }
        gsap.to(button, {
            scale: 0.9,
            duration: 0.1,
            ease: "back.inOut(1.8)",
            overwrite: "auto",
        });
    });

    const resetButtonScale = (e) => {
        const targetScale = e.pointerType === "mouse" && button.matches(":hover") ? 1.12 : 1;
        gsap.to(button, {
            scale: targetScale,
            duration: 0.18,
            ease: "back.out(1.8)",
            overwrite: "auto",
            onComplete: () => {
                if (targetScale === 1) {
                    gsap.set(button, { clearProps: "transform" });
                }
            },
        });
    };

    button.addEventListener("pointerup", resetButtonScale);
    button.addEventListener("pointercancel", resetButtonScale);
}

[aboutButton, contactButton, soundButton, themeToggleBtn, closeButton, contactCloseButton].forEach((btn) =>
    bindInteractiveButton(btn, true)
);
[enterButton, withoutEnterButton].forEach((btn) => bindInteractiveButton(btn, false));

//! Hi Section Animation (Reverts & Removes Every SplitText / DOM Element Immediately After Use!)
const hiSectionAnimation = () => {
    const ids = ["hiSection1", "hiSection2", "hiSection3", "hiSection4"];
    const els = ids.map((id) => document.getElementById(id));
    const splits = els.map((el) => new SplitText(el, { type: "chars" }));

    const cleanupStep = (index) => {
        if (splits[index]) {
            splits[index].revert();
            splits[index] = null;
        }
        if (els[index]) {
            els[index].remove();
            els[index] = null;
        }
    };

    const textTimeline = gsap.timeline({
        defaults: { ease: "back.out(1.5)" },
        onComplete: () => {
            for (let i = 0; i < 4; i++) cleanupStep(i);
            textTimeline.kill();
        },
    });

    textTimeline.set(".hi-section", { autoAlpha: 1 });

    textTimeline
        .from(splits[0].chars, {
            y: -40,
            autoAlpha: 0,
            scale: 0,
            duration: 0.7,
            stagger: { each: 0.05, from: "start" },
        })
        .to(
            splits[0].chars,
            {
                y: -40,
                opacity: 0,
                scale: 0,
                duration: 0.5,
                stagger: { each: 0.05, from: "end" },
                onComplete: () => cleanupStep(0),
            },
            "+=0.7"
        )
        .from(splits[1].chars, {
            y: -40,
            opacity: 0,
            scale: 0,
            duration: 0.5,
            stagger: { each: 0.05, from: "start" },
        })
        .to(
            splits[1].chars,
            {
                y: -40,
                opacity: 0,
                scale: 0,
                duration: 0.5,
                stagger: { each: 0.05, from: "end" },
                onComplete: () => cleanupStep(1),
            },
            "+=0.7"
        )
        .from(splits[2].chars, {
            y: -40,
            opacity: 0,
            scale: 0,
            duration: 0.5,
            stagger: { each: 0.05, from: "start" },
        })
        .to(
            splits[2].chars,
            {
                y: -40,
                opacity: 0,
                scale: 0,
                duration: 0.5,
                stagger: { each: 0.05, from: "end" },
                onComplete: () => cleanupStep(2),
            },
            "+=0.7"
        )
        .from(splits[3].chars, {
            y: -40,
            opacity: 0,
            scale: 0,
            duration: 0.5,
            stagger: { each: 0.05, from: "start" },
        })
        .to(
            splits[3].chars,
            {
                y: -40,
                opacity: 0,
                scale: 0,
                duration: 0.5,
                stagger: { each: 0.05, from: "end" },
                onStart: () => {
                    gsap.delayedCall(0.5, playWhooshSound);
                },
                onComplete: () => cleanupStep(3),
            },
            "+=0.7"
        );
};

//! Loading Page Animation
const loadingIntroTl = gsap.timeline({
    defaults: { ease: "power3.inOut", duration: 0.25 },
});
gsap.set(loadingText, { opacity: 0, scale: 0.5 });
gsap.set(enterButton, { opacity: 0, scale: 0.5 });
gsap.set(withoutEnterButton, { opacity: 0, scale: 0.5 });

const fontsReadyPromise = document.fonts ? document.fonts.ready : Promise.resolve();

fontsReadyPromise.then(() => {
    if (loadingText) {
        loadingIntroTl.to(loadingText, { opacity: 1, scale: 1 });
    }
});

function startRoomEntrySequence(withMusic) {
    ensureAudioUnlocked();
    preloadNightTexturesSmoothly();

    firstMonitorVideo.play().then(() => firstMonitorVideo.pause()).catch(() => {});
    secondMonitorVideo.play().then(() => secondMonitorVideo.pause()).catch(() => {});

    if (withMusic) {
        bgMusic.load();
        const prevVol = bgMusic.volume;
        bgMusic.volume = 0;
        bgMusic
            .play()
            .then(() => {
                bgMusic.pause();
                bgMusic.currentTime = 0;
                bgMusic.volume = prevVol;
            })
            .catch(() => {
                bgMusic.volume = prevVol;
            });
    }

    const entryTl = gsap.timeline({
        defaults: { ease: "power2.inOut", duration: 0.5 },
    });

    entryTl
        .to(enterButton, { opacity: 0, scale: 0, display: "none" }, "<")
        .to(withoutEnterButton, { opacity: 0, scale: 0, display: "none" }, "<")
        .to(
            loadingText,
            {
                opacity: 0,
                scale: 0,
                display: "none",
                onComplete: () => {
                    hiSectionAnimation();
                },
            },
            "<"
        )
        .to(loadingPage, {
            clipPath: "polygon(0% 0%, 100% 0%, 100% 0%, 0% 0%)",
            webkitClipPath: "polygon(0% 0%, 100% 0%, 100% 0%, 0% 0%)",
            ease: "power1.inOut",
            delay: 11,
            onStart: () => {
                firstMonitorVideo.play().catch(() => {});
            },
            onComplete: () => {
                isExperienceEntered = true;
                needsRaycast = true;
                secondMonitorVideo.play().catch(() => {});
                keyboardKeyAnimation(keyboardKeys, true);
                landingAnimation();
                navigationLandingAnimation();

                if (withMusic) {
                    gsap.delayedCall(2.3, () => {
                        bgMusic.play().catch((error) => {
                            console.error("Error playing background music:", error);
                        });
                    });
                }

                // Completely destroy and dereference all loading screen & intro DOM nodes + timelines from memory!
                loadingIntroTl.kill();
                entryTl.kill();
                if (withoutEnterButton) withoutEnterButton.remove();
                if (enterButton) enterButton.remove();
                if (loadingText) loadingText.remove();
                if (loadingPage) loadingPage.remove();
                withoutEnterButton = null;
                enterButton = null;
                loadingText = null;
                loadingPage = null;
            },
        });
}

//! Loading Manager Events
manager.onProgress = (url, loaded, total) => {
    if (!loadingText) return;
    const progress = (loaded / total) * 100;
    loadingText.textContent = `${progress.toFixed(0)}% Loaded`;
};

manager.onLoad = () => {
    fontsReadyPromise.then(() => {
        if (!loadingText) return;
        loadingText.textContent = "Loading Complete";

        const tl1 = gsap.timeline({
            defaults: { ease: "power3.inOut", duration: 0.25 },
            onComplete: () => tl1.kill(),
        });

        tl1.to(enterButton, { opacity: 1, scale: 1, pointerEvents: "auto" }, "+<0.1").to(
            withoutEnterButton,
            { opacity: 1, scale: 1, pointerEvents: "auto" },
            "+<0.2"
        );

        enterButton.addEventListener(
            "click",
            () => {
                setSoundButtonState(true);
                startRoomEntrySequence(true);
            },
            { once: true }
        );

        withoutEnterButton.addEventListener(
            "click",
            () => {
                setSoundButtonState(false);
                startRoomEntrySequence(false);
            },
            { once: true }
        );
    });
};

//? Navigation Landing Animation (Reverts SplitText & Clears Compositing Layers on Completion!)
const navLogo = document.querySelector(".nav-Logo");
const navigationLandingAnimation = () => {
    let navLogoTexts = new SplitText(navLogo, { type: "chars" });
    navLogoTexts.chars.forEach((char) => {
        gsap.set(char, { opacity: 0, scale: 0, y: -100 });
    });
    gsap.set(navLogo, { autoAlpha: 1 });
    gsap.set([aboutButton, contactButton, soundButton, themeToggleBtn], {
        autoAlpha: 1,
    });

    const navTl = gsap.timeline({
        defaults: { ease: "back.out(1.8)", duration: 0.5 },
        onComplete: () => {
            // Free temporary SplitText char wrappers on MIA logo & clear temporary GPU transform layers on buttons
            if (navLogoTexts) {
                navLogoTexts.revert();
                navLogoTexts = null;
            }
            gsap.set([navLogo, aboutButton, contactButton, soundButton, themeToggleBtn], {
                clearProps: "transform",
            });
            navTl.kill();
        },
    });

    navTl
        .to(navLogoTexts.chars, {
            opacity: 1,
            scale: 1,
            y: 0,
            stagger: { each: 0.05, from: "start" },
        })
        .fromTo(aboutButton, { opacity: 0, scale: 0, y: -100 }, { opacity: 1, scale: 1, y: 0 }, "-=0.3")
        .fromTo(contactButton, { opacity: 0, scale: 0, y: -100 }, { opacity: 1, scale: 1, y: 0 }, "-=0.3")
        .fromTo(soundButton, { opacity: 0, scale: 0, y: -100 }, { opacity: 1, scale: 1, y: 0 }, "-=0.3")
        .fromTo(themeToggleBtn, { opacity: 0, scale: 0, y: -100 }, { opacity: 1, scale: 1, y: 0 }, "-=0.3");
};

//! Resize
window.addEventListener("resize", () => {
    sizes.width = window.innerWidth;
    sizes.height = window.innerHeight;

    camera.aspect = sizes.width / sizes.height;
    camera.updateProjectionMatrix();
    applyResponsiveCameraBounds(false);

    renderer.setSize(sizes.width, sizes.height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

    // Keep toggle handle aligned if viewport crosses Phone / Tablet / Desktop breakpoint while in Night mode
    if (isNight) {
        gsap.set(toggleHandle, { x: getToggleTravelX() });
    }

    needsRaycast = true;
});
