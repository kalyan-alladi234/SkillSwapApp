import { initializeApp } from "https://www.gstatic.com/firebasejs/10.9.0/firebase-app.js";
import {
    getAuth,
    createUserWithEmailAndPassword,
    signInWithEmailAndPassword,
    signOut,
    onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.9.0/firebase-auth.js";
import {
    getFirestore,
    doc,
    setDoc,
    getDoc,
    collection,
    getDocs,
    addDoc,
    serverTimestamp,
    query,
    onSnapshot,
    where,
    orderBy
} from "https://www.gstatic.com/firebasejs/10.9.0/firebase-firestore.js";

/* Replace with your own Firebase config */
const firebaseConfig = {
    apiKey: "AIzaSyC_NtOHcDXve4Fbz1e689vzVbNtzksIpzg",
            authDomain: "swap-app-cf4da.firebaseapp.com",
            projectId: "swap-app-cf4da",
            storageBucket: "swap-app-cf4da.appspot.com",
            messagingSenderId: "102527007663",
            appId: "1:102527007663:web:a37ba3f3ceedbe5f080d5a",
            measurementId: "G-B1GP34VLQ8"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

let currentUserEmail = "";
const displayedMatchNotifications = new Set();

let unsubscribeMatchNotifications = null;
let unsubscribeSessions = null;
let unsubscribeForum = null;
let unsubscribeMessages = null;
let unsubscribeFeedback = null;

/* DOM Elements */
const loginEmailInput = document.getElementById("loginEmail");
const loginPasswordInput = document.getElementById("loginPassword");
const loginBtn = document.getElementById("loginBtn");
const loginSection = document.getElementById("loginSection");

const registerEmailInput = document.getElementById("registerEmail");
const registerPasswordInput = document.getElementById("registerPassword");
const registerConfirmPasswordInput = document.getElementById("registerConfirmPassword");
const registerBtn = document.getElementById("registerBtn");
const registerSection = document.getElementById("registerSection");

const authMessage = document.getElementById("authMessage");
const authContainer = document.getElementById("authContainer");
const showRegisterBtn = document.getElementById("showRegisterBtn");
const showLoginBtn = document.getElementById("showLoginBtn");

const logoutBtn = document.getElementById("logoutBtn");
const appContent = document.getElementById("appContent");

/* Utility */
function displayMessage(message, type = "success") {
    authMessage.textContent = message;
    authMessage.className = `message ${type}`;
    authMessage.classList.remove("hidden");

    setTimeout(() => {
        authMessage.classList.add("hidden");
        authMessage.textContent = "";
    }, 4000);
}

function normalizeSkill(value) {
    return value.trim().toLowerCase();
}

function clearRealtimeListeners() {
    if (unsubscribeMatchNotifications) {
        unsubscribeMatchNotifications();
        unsubscribeMatchNotifications = null;
    }
    if (unsubscribeSessions) {
        unsubscribeSessions();
        unsubscribeSessions = null;
    }
    if (unsubscribeForum) {
        unsubscribeForum();
        unsubscribeForum = null;
    }
    if (unsubscribeMessages) {
        unsubscribeMessages();
        unsubscribeMessages = null;
    }
    if (unsubscribeFeedback) {
        unsubscribeFeedback();
        unsubscribeFeedback = null;
    }
}

function resetAppUI() {
    document.getElementById("profileForm").reset();
    document.getElementById("teachSkillLevel").value = "Beginner";
    document.getElementById("learnSkillLevel").value = "Beginner";
    document.getElementById("matchNotifications").innerHTML = "<p>Waiting for relevant skill matches...</p>";
    document.getElementById("matchResults").innerHTML = "<p>Update your profile to find matches!</p>";
    document.getElementById("upcomingSessions").innerHTML = "<p>No upcoming sessions.</p>";
    document.getElementById("forumPosts").innerHTML = "<p>No forum posts yet. Be the first to post!</p>";
    document.getElementById("chatMessages").innerHTML = "<p>No messages yet.</p>";
    document.getElementById("receivedFeedback").innerHTML = "<p>No feedback received yet.</p>";
    document.getElementById("forumTitle").value = "";
    document.getElementById("forumContent").value = "";
    document.getElementById("chatBox").value = "";
    document.getElementById("feedbackTargetEmail").value = "";
    document.getElementById("feedbackText").value = "";
    document.getElementById("rating").value = "5";
}

window.displayPage = (pageId) => {
    document.querySelectorAll(".app-page-section").forEach((page) => {
        page.style.display = "none";
    });

    const activePage = document.getElementById(pageId);
    if (activePage) {
        activePage.style.display = "block";
    }
};

window.toggleDarkMode = () => {
    document.body.classList.toggle("dark-mode");
};

window.logout = async () => {
    try {
        await signOut(auth);
        displayMessage("Logged out successfully!", "success");
    } catch (error) {
        console.error("Logout Error:", error);
        displayMessage("Error logging out. Please try again.", "error");
    }
};

/* Auth form toggle */
showRegisterBtn.addEventListener("click", (event) => {
    event.preventDefault();
    loginSection.classList.add("hidden");
    registerSection.classList.remove("hidden");
    authMessage.classList.add("hidden");
    loginEmailInput.value = "";
    loginPasswordInput.value = "";
});

showLoginBtn.addEventListener("click", (event) => {
    event.preventDefault();
    registerSection.classList.add("hidden");
    loginSection.classList.remove("hidden");
    authMessage.classList.add("hidden");
    registerEmailInput.value = "";
    registerPasswordInput.value = "";
    registerConfirmPasswordInput.value = "";
});

/* Register */
registerBtn.addEventListener("click", async () => {
    const email = registerEmailInput.value.trim();
    const password = registerPasswordInput.value;
    const confirmPassword = registerConfirmPasswordInput.value;

    if (!email || !password || !confirmPassword) {
        displayMessage("Please enter email, password, and confirm password.", "error");
        return;
    }

    if (password.length < 6) {
        displayMessage("Password should be at least 6 characters.", "error");
        return;
    }

    if (password !== confirmPassword) {
        displayMessage("Passwords do not match.", "error");
        return;
    }

    try {
        await createUserWithEmailAndPassword(auth, email, password);
        displayMessage("Registration successful! You are now logged in.", "success");
        registerEmailInput.value = "";
        registerPasswordInput.value = "";
        registerConfirmPasswordInput.value = "";
    } catch (error) {
        console.error("Registration Error:", error);
        let errorMessage = "Registration failed. Please try again.";

        if (error.code === "auth/email-already-in-use") {
            errorMessage = "This email is already in use.";
        } else if (error.code === "auth/invalid-email") {
            errorMessage = "Invalid email format.";
        } else if (error.code === "auth/weak-password") {
            errorMessage = "Password is too weak.";
        }

        displayMessage(errorMessage, "error");
    }
});

/* Login */
loginBtn.addEventListener("click", async () => {
    const email = loginEmailInput.value.trim();
    const password = loginPasswordInput.value;

    if (!email || !password) {
        displayMessage("Please enter both email and password.", "error");
        return;
    }

    try {
        await signInWithEmailAndPassword(auth, email, password);
        displayMessage("Logged in successfully!", "success");
        loginEmailInput.value = "";
        loginPasswordInput.value = "";
    } catch (error) {
        console.error("Login Error:", error);
        let errorMessage = "Login failed. Please check your credentials.";

        if (error.code === "auth/invalid-credential") {
            errorMessage = "Invalid email or password.";
        } else if (error.code === "auth/user-disabled") {
            errorMessage = "Your account has been disabled.";
        }

        displayMessage(errorMessage, "error");
    }
});

/* Auth state */
onAuthStateChanged(auth, async (user) => {
    clearRealtimeListeners();

    if (user) {
        currentUserEmail = user.email;
        authContainer.classList.add("hidden");
        logoutBtn.classList.remove("hidden");
        appContent.classList.remove("hidden");
        authMessage.textContent = "";

        await loadUserProfileAndMatches();
        loadMatchNotifications();
        loadUpcomingSessions();
        loadForumPosts();
        loadMessages();
        loadReceivedSessionFeedback();

        displayPage("profileSection");
    } else {
        currentUserEmail = "";
        displayedMatchNotifications.clear();

        authContainer.classList.remove("hidden");
        loginSection.classList.remove("hidden");
        registerSection.classList.add("hidden");
        logoutBtn.classList.add("hidden");
        appContent.classList.add("hidden");
        authMessage.textContent = "Please log in or register.";

        resetAppUI();
    }
});

/* Profile */
document.getElementById("profileForm").addEventListener("submit", submitProfile);

async function submitProfile(event) {
    event.preventDefault();

    const name = document.getElementById("name").value.trim();
    const teach = normalizeSkill(document.getElementById("teach").value);
    const learn = normalizeSkill(document.getElementById("learn").value);
    const interests = document
        .getElementById("interests")
        .value.trim()
        .toLowerCase()
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean);

    const teachSkillLevel = document.getElementById("teachSkillLevel").value;
    const learnSkillLevel = document.getElementById("learnSkillLevel").value;

    if (!currentUserEmail) {
        displayMessage("Please log in to create or update your profile.", "error");
        return;
    }

    try {
        await setDoc(
            doc(db, "users", currentUserEmail),
            {
                name,
                teach,
                learn,
                interests,
                teachSkillLevel,
                learnSkillLevel,
                email: currentUserEmail
            },
            { merge: true }
        );

        displayMessage("Profile updated successfully!", "success");

        await loadUserProfileAndMatches();
    } catch (error) {
        console.error("Error submitting profile:", error);
        displayMessage("Error submitting profile. Please try again.", "error");
    }
}

async function loadUserProfileAndMatches() {
    if (!currentUserEmail) return;

    try {
        const userDocRef = doc(db, "users", currentUserEmail);
        const userDocSnap = await getDoc(userDocRef);

        if (userDocSnap.exists()) {
            const userData = userDocSnap.data();

            document.getElementById("name").value = userData.name || "";
            document.getElementById("teach").value = userData.teach || "";
            document.getElementById("learn").value = userData.learn || "";
            document.getElementById("interests").value = (userData.interests || []).join(", ");
            document.getElementById("teachSkillLevel").value = userData.teachSkillLevel || "Beginner";
            document.getElementById("learnSkillLevel").value = userData.learnSkillLevel || "Beginner";

            await displayMatches(
                userData.teach || "",
                userData.learn || "",
                userData.interests || []
            );
        } else {
            document.getElementById("profileForm").reset();
            document.getElementById("teachSkillLevel").value = "Beginner";
            document.getElementById("learnSkillLevel").value = "Beginner";
            document.getElementById("matchResults").innerHTML = "<p>Update your profile to find matches!</p>";
        }
    } catch (error) {
        console.error("Error loading user profile:", error);
        displayMessage("Error loading user profile.", "error");
    }
}

async function displayMatches(currentUserTeachSkill, currentUserLearnSkill, currentUserInterests) {
    const matchDiv = document.getElementById("matchResults");
    matchDiv.innerHTML = "";

    try {
        const querySnapshot = await getDocs(collection(db, "users"));
        const matchesFound = [];

        querySnapshot.forEach((docSnap) => {
            const otherUser = docSnap.data();

            if (docSnap.id === currentUserEmail) return;

            const otherUserTeaches = otherUser.teach || "";
            const otherUserLearns = otherUser.learn || "";
            const otherUserInterests = otherUser.interests || [];

            let matchScore = 0;
            const matchReasons = [];

            if (currentUserLearnSkill && otherUserTeaches === currentUserLearnSkill) {
                matchScore += 5;
                matchReasons.push(`Can teach you ${otherUserTeaches}`);
            }

            if (currentUserTeachSkill && otherUserLearns === currentUserTeachSkill) {
                matchScore += 5;
                matchReasons.push(`Wants to learn your skill ${currentUserTeachSkill}`);
            }

            const commonInterests = currentUserInterests.filter((interest) =>
                otherUserInterests.includes(interest)
            );

            if (commonInterests.length > 0) {
                matchScore += commonInterests.length;
                matchReasons.push(`Shares interests: ${commonInterests.join(", ")}`);
            }

            if (matchScore > 0) {
                matchesFound.push({
                    user: otherUser,
                    score: matchScore,
                    reasons: matchReasons
                });
            }
        });

        if (matchesFound.length === 0) {
            matchDiv.innerHTML = "<p>No matches found yet. Update your profile for better matches!</p>";
            return;
        }

        matchesFound.sort((a, b) => b.score - a.score);

        matchesFound.forEach((match) => {
            const matchElement = document.createElement("div");
            matchElement.className = "match";
            matchElement.innerHTML = `
                <h4>${match.user.name || match.user.email}</h4>
                <p><strong>Teaches:</strong> ${match.user.teach || "N/A"}</p>
                <p><strong>Wants to Learn:</strong> ${match.user.learn || "N/A"}</p>
                <p><strong>Skill Level (Teaches):</strong> ${match.user.teachSkillLevel || "N/A"}</p>
                <p><strong>Interests:</strong> ${(match.user.interests || []).join(", ") || "N/A"}</p>
                <p><strong>Match Score:</strong> ${match.score}</p>
                <p><strong>Reasons:</strong> ${match.reasons.join("; ")}</p>
                <button type="button" onclick="proposeSession('${match.user.email}', '${match.user.teach || ""}')">
                    Propose Session
                </button>
            `;
            matchDiv.appendChild(matchElement);
        });
    } catch (error) {
        console.error("Error displaying matches:", error);
        matchDiv.innerHTML = "<p>Error loading matches.</p>";
    }
}

/* Match notifications */
function loadMatchNotifications() {
    if (!currentUserEmail) return;

    const notificationsDiv = document.getElementById("matchNotifications");

    unsubscribeMatchNotifications = onSnapshot(
        collection(db, "users"),
        async (snapshot) => {
            const currentUserProfileSnap = await getDoc(doc(db, "users", currentUserEmail));
            const currentUserProfile = currentUserProfileSnap.exists()
                ? currentUserProfileSnap.data()
                : null;

            if (!currentUserProfile || (!currentUserProfile.teach && !currentUserProfile.learn)) {
                notificationsDiv.innerHTML = "<p>Please complete your profile (teach/learn skills) to see match notifications.</p>";
                return;
            }

            const newPotentialMatches = [];

            snapshot.docChanges().forEach((change) => {
                if (change.type !== "added" && change.type !== "modified") return;

                const otherUser = change.doc.data();
                if (change.doc.id === currentUserEmail) return;

                const otherUserTeaches = otherUser.teach || "";
                const otherUserLearns = otherUser.learn || "";

                let notificationMessage = "";
                let matchIdentified = false;

                if (currentUserProfile.learn && otherUserTeaches === currentUserProfile.learn) {
                    const notificationKey = `${change.doc.id}-teaches-${otherUserTeaches}`;
                    if (!displayedMatchNotifications.has(notificationKey)) {
                        notificationMessage += `${otherUser.name || otherUser.email} can teach "${otherUserTeaches}". `;
                        displayedMatchNotifications.add(notificationKey);
                        matchIdentified = true;
                    }
                }

                if (currentUserProfile.teach && otherUserLearns === currentUserProfile.teach) {
                    const notificationKey = `${change.doc.id}-learns-${otherUserLearns}`;
                    if (!displayedMatchNotifications.has(notificationKey)) {
                        notificationMessage += `${otherUser.name || otherUser.email} wants to learn "${otherUserLearns}". `;
                        displayedMatchNotifications.add(notificationKey);
                        matchIdentified = true;
                    }
                }

                if (matchIdentified && notificationMessage) {
                    newPotentialMatches.push({
                        message: notificationMessage.trim(),
                        email: otherUser.email
                    });
                }
            });

            if (newPotentialMatches.length === 0 && notificationsDiv.children.length === 0) {
                notificationsDiv.innerHTML = "<p>Waiting for relevant skill matches...</p>";
                return;
            }

            if (newPotentialMatches.length > 0) {
                if (notificationsDiv.innerHTML.includes("Waiting for relevant skill matches")) {
                    notificationsDiv.innerHTML = "";
                }

                newPotentialMatches.forEach((match) => {
                    const notificationElement = document.createElement("div");
                    notificationElement.className = "notification-item";
                    notificationElement.innerHTML = `
                        <p><strong>New Match!</strong> ${match.message}</p>
                        <button type="button" onclick="displayPage('matchesSection')">View Matches</button>
                        <button type="button" onclick="proposeSession('${match.email}', '')">
                            Propose Session with ${match.email.split("@")[0]}
                        </button>
                    `;
                    notificationsDiv.prepend(notificationElement);
                });
            }
        },
        (error) => {
            console.error("Error listening to match notifications:", error);
            notificationsDiv.innerHTML = "<p>Error loading match notifications.</p>";
        }
    );
}

/* Sessions */
window.proposeSession = (partnerEmail, proposedSkill = "") => {
    document.getElementById("sessionPartnerEmail").value = partnerEmail;
    document.getElementById("sessionSkill").value = proposedSkill || "";
    displayPage("sessionsSection");
    displayMessage(`Ready to propose a session with ${partnerEmail}!`, "success");
};

window.scheduleSession = async () => {
    const partnerEmail = document.getElementById("sessionPartnerEmail").value.trim();
    const sessionSkill = document.getElementById("sessionSkill").value.trim();
    const sessionDateTime = document.getElementById("sessionDateTime").value;
    const sessionDuration = document.getElementById("sessionDuration").value;
    const sessionType = document.getElementById("sessionType").value;

    if (!currentUserEmail) {
        displayMessage("Please log in to schedule a session.", "error");
        return;
    }

    if (!partnerEmail || !sessionSkill || !sessionDateTime) {
        displayMessage("Please fill in all session details.", "error");
        return;
    }

    if (partnerEmail === currentUserEmail) {
        displayMessage("You cannot schedule a session with yourself.", "error");
        return;
    }

    try {
        await addDoc(collection(db, "sessions"), {
            initiator: currentUserEmail,
            partner: partnerEmail,
            participants: [currentUserEmail, partnerEmail],
            skill: sessionSkill,
            dateTime: new Date(sessionDateTime),
            duration: Number(sessionDuration),
            type: sessionType,
            status: "pending",
            timestamp: serverTimestamp()
        });

        displayMessage("Session proposed successfully! Waiting for partner confirmation.", "success");

        document.getElementById("sessionPartnerEmail").value = "";
        document.getElementById("sessionSkill").value = "";
        document.getElementById("sessionDateTime").value = "";
        document.getElementById("sessionDuration").value = "30";
        document.getElementById("sessionType").value = "virtual";
    } catch (error) {
        console.error("Error scheduling session:", error);
        displayMessage("Error scheduling session. Please try again.", "error");
    }
};

function loadUpcomingSessions() {
    if (!currentUserEmail) return;

    const upcomingSessionsDiv = document.getElementById("upcomingSessions");
    upcomingSessionsDiv.innerHTML = "";

    const initiatorQuery = query(
        collection(db, "sessions"),
        where("initiator", "==", currentUserEmail)
    );

    const partnerQuery = query(
        collection(db, "sessions"),
        where("partner", "==", currentUserEmail)
    );

    let initiatorSessions = [];
    let partnerSessions = [];

    const renderSessions = () => {
        const allSessionsMap = new Map();

        [...initiatorSessions, ...partnerSessions].forEach((session) => {
            allSessionsMap.set(session.id, session);
        });

        const allSessions = Array.from(allSessionsMap.values());

        allSessions.sort((a, b) => {
            const aTime = a.dateTime?.toDate ? a.dateTime.toDate().getTime() : 0;
            const bTime = b.dateTime?.toDate ? b.dateTime.toDate().getTime() : 0;
            return aTime - bTime;
        });

        if (allSessions.length === 0) {
            upcomingSessionsDiv.innerHTML = "<p>No upcoming sessions.</p>";
            return;
        }

        upcomingSessionsDiv.innerHTML = "";

        allSessions.forEach((data) => {
            const sessionTime = data.dateTime?.toDate
                ? data.dateTime.toDate().toLocaleString()
                : "N/A";

            const otherPerson =
                data.initiator === currentUserEmail ? data.partner : data.initiator;

            const sessionElement = document.createElement("div");
            sessionElement.innerHTML = `
                <h4>Skill: ${data.skill} with ${otherPerson}</h4>
                <p>When: ${sessionTime}</p>
                <p>Duration: ${data.duration} mins</p>
                <p>Type: ${data.type}</p>
                <p>Status: ${data.status}</p>
                ${
                    data.status === "pending" && data.partner === currentUserEmail
                        ? `<button onclick="acceptSession('${data.id}')">Accept</button>`
                        : ""
                }
                ${
                    data.status === "pending" && data.initiator === currentUserEmail
                        ? `<button disabled>Waiting for ${data.partner.split("@")[0]} to accept</button>`
                        : ""
                }
                <button onclick="cancelSession('${data.id}')">Cancel</button>
            `;
            upcomingSessionsDiv.appendChild(sessionElement);
        });
    };

    onSnapshot(
        initiatorQuery,
        (snapshot) => {
            initiatorSessions = snapshot.docs.map((docSnap) => ({
                ...docSnap.data(),
                id: docSnap.id
            }));
            renderSessions();
        },
        (error) => {
            console.error("Error loading initiator sessions:", error);
            upcomingSessionsDiv.innerHTML = `<p>Error loading sessions: ${error.message}</p>`;
        }
    );

    onSnapshot(
        partnerQuery,
        (snapshot) => {
            partnerSessions = snapshot.docs.map((docSnap) => ({
                ...docSnap.data(),
                id: docSnap.id
            }));
            renderSessions();
        },
        (error) => {
            console.error("Error loading partner sessions:", error);
            upcomingSessionsDiv.innerHTML = `<p>Error loading sessions: ${error.message}</p>`;
        }
    );
}

window.acceptSession = async (sessionId) => {
    try {
        await setDoc(doc(db, "sessions", sessionId), { status: "accepted" }, { merge: true });
        displayMessage("Session accepted!", "success");
    } catch (error) {
        console.error("Error accepting session:", error);
        displayMessage("Error accepting session.", "error");
    }
};

window.cancelSession = async (sessionId) => {
    try {
        await setDoc(doc(db, "sessions", sessionId), { status: "cancelled" }, { merge: true });
        displayMessage("Session cancelled.", "success");
    } catch (error) {
        console.error("Error cancelling session:", error);
        displayMessage("Error cancelling session.", "error");
    }
};

/* Forum */
window.submitForumPost = async () => {
    const title = document.getElementById("forumTitle").value.trim();
    const content = document.getElementById("forumContent").value.trim();

    if (!currentUserEmail) {
        displayMessage("Please log in to post to the forum.", "error");
        return;
    }

    if (!title || !content) {
        displayMessage("Please enter both title and content for your post.", "error");
        return;
    }

    try {
        await addDoc(collection(db, "forumPosts"), {
            author: currentUserEmail,
            title,
            content,
            timestamp: serverTimestamp()
        });

        displayMessage("Post submitted successfully!", "success");
        document.getElementById("forumTitle").value = "";
        document.getElementById("forumContent").value = "";
    } catch (error) {
        console.error("Error submitting forum post:", error);
        displayMessage("Error submitting forum post. Please try again.", "error");
    }
};

function loadForumPosts() {
    const forumPostsDiv = document.getElementById("forumPosts");
    forumPostsDiv.innerHTML = "";

    const forumQuery = query(collection(db, "forumPosts"), orderBy("timestamp", "desc"));

    unsubscribeForum = onSnapshot(
        forumQuery,
        (snapshot) => {
            if (snapshot.empty) {
                forumPostsDiv.innerHTML = "<p>No forum posts yet. Be the first to post!</p>";
                return;
            }

            forumPostsDiv.innerHTML = "";
            snapshot.forEach((docSnap) => {
                const data = docSnap.data();
                const postTime = data.timestamp
                    ? new Date(data.timestamp.toDate()).toLocaleString()
                    : "Loading...";

                const postElement = document.createElement("div");
                postElement.innerHTML = `
                    <h4>${data.title}</h4>
                    <p>${data.content}</p>
                    <small>By ${data.author.split("@")[0]} on ${postTime}</small>
                `;

                forumPostsDiv.appendChild(postElement);
            });
        },
        (error) => {
            console.error("Error listening to forum posts:", error);
            forumPostsDiv.innerHTML = "<p>Error loading forum posts.</p>";
        }
    );
}

/* Messaging */
window.sendMessage = async () => {
    const messageContent = document.getElementById("chatBox").value.trim();

    if (!currentUserEmail) {
        displayMessage("Please log in to send messages.", "error");
        return;
    }

    if (!messageContent) {
        displayMessage("Message cannot be empty.", "error");
        return;
    }

    try {
        await addDoc(collection(db, "messages"), {
            sender: currentUserEmail,
            message: messageContent,
            timestamp: serverTimestamp()
        });

        document.getElementById("chatBox").value = "";
    } catch (error) {
        console.error("Error sending message:", error);
        displayMessage("Error sending message. Please try again.", "error");
    }
};

function loadMessages() {
    const chatMessagesDiv = document.getElementById("chatMessages");
    chatMessagesDiv.innerHTML = "";

    const messagesQuery = query(collection(db, "messages"), orderBy("timestamp", "asc"));

    unsubscribeMessages = onSnapshot(
        messagesQuery,
        (snapshot) => {
            if (snapshot.empty) {
                chatMessagesDiv.innerHTML = "<p>No messages yet.</p>";
                return;
            }

            chatMessagesDiv.innerHTML = "";

            snapshot.forEach((docSnap) => {
                const data = docSnap.data();
                const messageTime = data.timestamp
                    ? new Date(data.timestamp.toDate()).toLocaleString()
                    : "Loading...";

                const messageElement = document.createElement("p");
                messageElement.textContent = `${data.sender.split("@")[0]}: ${data.message} (${messageTime})`;
                chatMessagesDiv.appendChild(messageElement);
            });

            chatMessagesDiv.scrollTop = chatMessagesDiv.scrollHeight;
        },
        (error) => {
            console.error("Error listening to messages:", error);
            chatMessagesDiv.innerHTML = "<p>Error loading messages.</p>";
        }
    );
}

/* Feedback */
window.submitSessionFeedback = async () => {
    const targetEmail = document.getElementById("feedbackTargetEmail").value.trim();
    const rating = document.getElementById("rating").value;
    const feedbackText = document.getElementById("feedbackText").value.trim();

    if (!currentUserEmail) {
        displayMessage("Please log in to submit feedback.", "error");
        return;
    }

    if (!targetEmail || !rating) {
        displayMessage("Please enter partner email and a rating.", "error");
        return;
    }

    try {
        await addDoc(collection(db, "feedback"), {
            reviewer: currentUserEmail,
            target: targetEmail,
            rating: Number(rating),
            feedbackText,
            timestamp: serverTimestamp()
        });

        displayMessage("Feedback submitted successfully!", "success");
        document.getElementById("feedbackTargetEmail").value = "";
        document.getElementById("rating").value = "5";
        document.getElementById("feedbackText").value = "";
    } catch (error) {
        console.error("Error submitting feedback:", error);
        displayMessage("Error submitting feedback. Please try again.", "error");
    }
};

function loadReceivedSessionFeedback() {
    if (!currentUserEmail) return;

    const receivedFeedbackDiv = document.getElementById("receivedFeedback");
    receivedFeedbackDiv.innerHTML = "";

    const feedbackQuery = query(
        collection(db, "feedback"),
        where("target", "==", currentUserEmail),
        orderBy("timestamp", "desc")
    );

    unsubscribeFeedback = onSnapshot(
        feedbackQuery,
        (snapshot) => {
            if (snapshot.empty) {
                receivedFeedbackDiv.innerHTML = "<p>No feedback received yet.</p>";
                return;
            }

            receivedFeedbackDiv.innerHTML = "";

            snapshot.forEach((docSnap) => {
                const data = docSnap.data();
                const feedbackTime = data.timestamp
                    ? new Date(data.timestamp.toDate()).toLocaleString()
                    : "Loading...";

                const feedbackElement = document.createElement("div");
                feedbackElement.innerHTML = `
                    <h4>Rating: ${data.rating} Stars from ${data.reviewer.split("@")[0]}</h4>
                    <p>"${data.feedbackText || "No comments provided."}"</p>
                    <small>On: ${feedbackTime}</small>
                `;
                receivedFeedbackDiv.appendChild(feedbackElement);
            });
        },
        (error) => {
            console.error("Error listening to received feedback:", error);
            receivedFeedbackDiv.innerHTML = "<p>Error loading feedback.</p>";
        }
    );
}