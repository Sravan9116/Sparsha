package com.sparsha.app.ui.screens

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.rounded.AutoAwesome
import androidx.compose.material.icons.rounded.Check
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.ContentCopy
import androidx.compose.material.icons.rounded.MarkEmailRead
import androidx.compose.material.icons.rounded.Visibility
import androidx.compose.material.icons.rounded.VisibilityOff
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.sparsha.app.ui.theme.CosmicLatte
import com.sparsha.app.ui.theme.DeepBurgundy
import com.sparsha.app.ui.theme.DustyRose
import com.sparsha.app.ui.theme.EspressoCharcoal
import com.sparsha.app.ui.theme.FrostedWhite
import com.sparsha.app.ui.theme.MochaCream
import com.sparsha.app.ui.theme.SoftSage
import com.sparsha.app.ui.theme.WarmIvory
import com.sparsha.app.ui.viewmodel.SparshaUiState
import kotlinx.coroutines.delay
import java.security.SecureRandom

private val EMAIL_REGEX = Regex("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$")

private data class PasswordCheck(
    val rules: List<Pair<String, Boolean>>,
    val score: Int,
)

private fun evaluateAndroidPassword(password: String): PasswordCheck {
    val rules = listOf(
        "At least 8 characters" to (password.length >= 8),
        "One uppercase letter (A-Z)" to password.any { it.isUpperCase() },
        "One lowercase letter (a-z)" to password.any { it.isLowerCase() },
        "One number (0-9)" to password.any { it.isDigit() },
        "One special character (!@#\$...)" to password.any { !it.isLetterOrDigit() && !it.isWhitespace() },
    )
    return PasswordCheck(rules = rules, score = rules.count { it.second })
}

private fun generateStrongAndroidPassword(): String {
    val upper = "ABCDEFGHJKLMNPQRSTUVWXYZ"
    val lower = "abcdefghijkmnopqrstuvwxyz"
    val digits = "23456789"
    val special = "!@#\$%^&*()-_=+"
    val all = upper + lower + digits + special
    val rng = SecureRandom()
    val chars = mutableListOf(
        upper[rng.nextInt(upper.length)],
        lower[rng.nextInt(lower.length)],
        digits[rng.nextInt(digits.length)],
        special[rng.nextInt(special.length)],
    )
    repeat(10) { chars.add(all[rng.nextInt(all.length)]) }
    chars.shuffle(rng)
    return chars.joinToString("")
}

@Composable
fun SignInScreen(
    state: SparshaUiState,
    onSignIn: (String, String) -> Unit,
    onResendVerification: (String) -> Unit,
    onGoSignUp: () -> Unit,
    onGoForgot: () -> Unit,
    onBackHome: () -> Unit,
) {
    var email by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var showPassword by remember { mutableStateOf(false) }
    var localError by remember { mutableStateOf<String?>(null) }

    AuthScaffold(title = "Welcome back", onBack = onBackHome) {
        state.authNotice?.let { notice ->
            BannerBox(text = notice, isError = false)
        }
        (localError ?: state.errorMessage)?.let { err ->
            BannerBox(text = err, isError = true)
            if (err.contains("verify your email", ignoreCase = true) && EMAIL_REGEX.matches(email.trim())) {
                TextButton(onClick = { onResendVerification(email.trim()) }) {
                    Text("Resend verification email", color = DeepBurgundy, fontWeight = FontWeight.Bold)
                }
            }
        }
        state.statusMessage?.let { msg ->
            BannerBox(text = msg, isError = false)
        }

        OutlinedTextField(
            value = email,
            onValueChange = { email = it },
            label = { Text("Email address") },
            singleLine = true,
            modifier = Modifier.fillMaxWidth(),
        )
        OutlinedTextField(
            value = password,
            onValueChange = { password = it },
            label = { Text("Password") },
            singleLine = true,
            visualTransformation = if (showPassword) VisualTransformation.None else PasswordVisualTransformation(),
            trailingIcon = {
                IconButton(onClick = { showPassword = !showPassword }) {
                    Icon(
                        imageVector = if (showPassword) Icons.Rounded.VisibilityOff else Icons.Rounded.Visibility,
                        contentDescription = "Toggle password visibility",
                    )
                }
            },
            modifier = Modifier.fillMaxWidth(),
        )

        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.End) {
            TextButton(onClick = onGoForgot) {
                Text("Forgot password?", color = DeepBurgundy, fontSize = 12.sp)
            }
        }

        Button(
            onClick = {
                localError = null
                when {
                    !EMAIL_REGEX.matches(email.trim()) -> localError = "Please enter a valid email address."
                    password.isEmpty() -> localError = "Please enter your password."
                    else -> onSignIn(email.trim(), password)
                }
            },
            enabled = !state.authSubmitting,
            colors = ButtonDefaults.buttonColors(containerColor = DeepBurgundy, contentColor = WarmIvory),
            shape = RoundedCornerShape(16.dp),
            modifier = Modifier.fillMaxWidth(),
        ) {
            Text(if (state.authSubmitting) "Signing in..." else "Sign In", modifier = Modifier.padding(vertical = 4.dp))
        }

        TextButton(onClick = onGoSignUp, modifier = Modifier.align(Alignment.CenterHorizontally)) {
            Text("Don't have an account? Create one.", color = DeepBurgundy, fontWeight = FontWeight.SemiBold)
        }
    }
}

@Composable
fun SignUpScreen(
    state: SparshaUiState,
    onSignUp: (String, String, String) -> Unit,
    onGoSignIn: () -> Unit,
    onBackHome: () -> Unit,
) {
    val context = LocalContext.current
    var fullName by remember { mutableStateOf("") }
    var email by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var confirmPassword by remember { mutableStateOf("") }
    var showPassword by remember { mutableStateOf(false) }
    var suggested by remember { mutableStateOf<String?>(null) }
    var localError by remember { mutableStateOf<String?>(null) }

    val check = evaluateAndroidPassword(password)

    AuthScaffold(title = "Create your account", onBack = onBackHome) {
        (localError ?: state.errorMessage)?.let { err ->
            BannerBox(text = err, isError = true)
        }

        OutlinedTextField(
            value = fullName,
            onValueChange = { fullName = it },
            label = { Text("Full name") },
            singleLine = true,
            modifier = Modifier.fillMaxWidth(),
        )
        OutlinedTextField(
            value = email,
            onValueChange = { email = it },
            label = { Text("Email address") },
            singleLine = true,
            modifier = Modifier.fillMaxWidth(),
        )

        OutlinedButton(
            onClick = {
                val pwd = generateStrongAndroidPassword()
                suggested = pwd
                password = pwd
                confirmPassword = pwd
                showPassword = true
            },
            shape = RoundedCornerShape(50),
        ) {
            Icon(Icons.Rounded.AutoAwesome, contentDescription = null, tint = DeepBurgundy)
            Text(" Suggest strong password", color = DeepBurgundy, fontSize = 12.sp)
        }

        suggested?.let { pwd ->
            Surface(
                shape = RoundedCornerShape(14.dp),
                color = MochaCream,
                modifier = Modifier.fillMaxWidth(),
            ) {
                Row(
                    modifier = Modifier.padding(horizontal = 12.dp, vertical = 6.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween,
                ) {
                    Text(pwd, fontSize = 12.sp, fontWeight = FontWeight.Bold, color = EspressoCharcoal)
                    IconButton(onClick = {
                        val cm = context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
                        cm.setPrimaryClip(ClipData.newPlainText("Generated password", pwd))
                    }) {
                        Icon(Icons.Rounded.ContentCopy, contentDescription = "Copy password", tint = DeepBurgundy)
                    }
                }
            }
        }

        OutlinedTextField(
            value = password,
            onValueChange = { password = it },
            label = { Text("Password") },
            singleLine = true,
            visualTransformation = if (showPassword) VisualTransformation.None else PasswordVisualTransformation(),
            trailingIcon = {
                IconButton(onClick = { showPassword = !showPassword }) {
                    Icon(
                        imageVector = if (showPassword) Icons.Rounded.VisibilityOff else Icons.Rounded.Visibility,
                        contentDescription = "Toggle password",
                    )
                }
            },
            modifier = Modifier.fillMaxWidth(),
        )

        LinearProgressIndicator(
            progress = { check.score / 5f },
            color = if (check.score == 5) SoftSage else DeepBurgundy,
            modifier = Modifier.fillMaxWidth(),
        )
        check.rules.forEach { (label, met) ->
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                Icon(
                    imageVector = if (met) Icons.Rounded.Check else Icons.Rounded.Close,
                    contentDescription = null,
                    tint = if (met) DeepBurgundy else CosmicLatte,
                )
                Text(label, fontSize = 11.sp, color = EspressoCharcoal)
            }
        }

        OutlinedTextField(
            value = confirmPassword,
            onValueChange = { confirmPassword = it },
            label = { Text("Confirm password") },
            singleLine = true,
            visualTransformation = if (showPassword) VisualTransformation.None else PasswordVisualTransformation(),
            modifier = Modifier.fillMaxWidth(),
        )

        Button(
            onClick = {
                localError = null
                when {
                    fullName.trim().length < 2 -> localError = "Please enter your full name."
                    !EMAIL_REGEX.matches(email.trim()) -> localError = "Please enter a valid email address."
                    check.score < 5 -> localError = "Please satisfy all 5 password requirements."
                    password != confirmPassword -> localError = "Passwords do not match."
                    else -> onSignUp(fullName.trim(), email.trim(), password)
                }
            },
            enabled = !state.authSubmitting,
            colors = ButtonDefaults.buttonColors(containerColor = DeepBurgundy, contentColor = WarmIvory),
            shape = RoundedCornerShape(16.dp),
            modifier = Modifier.fillMaxWidth(),
        ) {
            Text(if (state.authSubmitting) "Creating account..." else "Create Account", modifier = Modifier.padding(vertical = 4.dp))
        }

        TextButton(onClick = onGoSignIn, modifier = Modifier.align(Alignment.CenterHorizontally)) {
            Text("Already have an account? Sign in.", color = DeepBurgundy, fontWeight = FontWeight.SemiBold)
        }
    }
}

@Composable
fun VerifyEmailScreen(
    state: SparshaUiState,
    onResend: (String) -> Unit,
    onGoSignIn: () -> Unit,
) {
    var cooldown by remember { mutableIntStateOf(60) }
    LaunchedEffect(cooldown) {
        if (cooldown > 0) {
            delay(1000)
            cooldown -= 1
        }
    }

    AuthScaffold(title = "Verify your email", onBack = onGoSignIn) {
        Icon(
            imageVector = Icons.Rounded.MarkEmailRead,
            contentDescription = null,
            tint = DeepBurgundy,
            modifier = Modifier.align(Alignment.CenterHorizontally),
        )
        Text(
            text = "We sent a confirmation link to ${state.pendingVerifyEmail}. Open the link in your email, then return here to sign in.",
            fontSize = 13.sp,
            color = EspressoCharcoal,
        )
        state.errorMessage?.let { BannerBox(it, isError = true) }
        state.statusMessage?.let { BannerBox(it, isError = false) }

        OutlinedButton(
            onClick = {
                onResend(state.pendingVerifyEmail)
                cooldown = 60
            },
            enabled = cooldown == 0 && state.pendingVerifyEmail.isNotBlank(),
            modifier = Modifier.fillMaxWidth(),
        ) {
            Text(
                text = if (cooldown > 0) "Resend verification email (${cooldown}s)" else "Resend verification email",
                color = DeepBurgundy,
            )
        }

        Button(
            onClick = onGoSignIn,
            colors = ButtonDefaults.buttonColors(containerColor = DeepBurgundy, contentColor = WarmIvory),
            modifier = Modifier.fillMaxWidth(),
        ) {
            Text("Go to Sign In")
        }
    }
}

@Composable
fun ForgotPasswordScreen(
    state: SparshaUiState,
    onSendReset: (String) -> Unit,
    onGoSignIn: () -> Unit,
) {
    var email by remember { mutableStateOf("") }
    var localError by remember { mutableStateOf<String?>(null) }

    AuthScaffold(title = "Reset your password", onBack = onGoSignIn) {
        (localError ?: state.errorMessage)?.let { BannerBox(it, isError = true) }
        state.statusMessage?.let { BannerBox(it, isError = false) }

        OutlinedTextField(
            value = email,
            onValueChange = { email = it },
            label = { Text("Registered email address") },
            singleLine = true,
            modifier = Modifier.fillMaxWidth(),
        )
        Button(
            onClick = {
                localError = null
                if (!EMAIL_REGEX.matches(email.trim())) {
                    localError = "Please enter a valid email address."
                } else {
                    onSendReset(email.trim())
                }
            },
            enabled = !state.authSubmitting,
            colors = ButtonDefaults.buttonColors(containerColor = DeepBurgundy, contentColor = WarmIvory),
            modifier = Modifier.fillMaxWidth(),
        ) {
            Text(if (state.authSubmitting) "Sending link..." else "Send Password Reset Link")
        }
    }
}

@Composable
private fun AuthScaffold(
    title: String,
    onBack: () -> Unit,
    content: @Composable ColumnScope.() -> Unit,
) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(
                Brush.verticalGradient(
                    colors = listOf(WarmIvory, DustyRose.copy(alpha = 0.14f), MochaCream.copy(alpha = 0.35f))
                )
            )
            .statusBarsPadding()
            .verticalScroll(rememberScrollState())
            .padding(20.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            IconButton(onClick = onBack) {
                Icon(Icons.AutoMirrored.Rounded.ArrowBack, contentDescription = "Back", tint = EspressoCharcoal)
            }
            Text(title, fontSize = 20.sp, fontWeight = FontWeight.Bold, color = EspressoCharcoal)
        }
        Surface(
            shape = RoundedCornerShape(28.dp),
            color = FrostedWhite,
            border = BorderStroke(1.dp, CosmicLatte),
            modifier = Modifier.fillMaxWidth(),
        ) {
            Column(
                modifier = Modifier.padding(18.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                content()
            }
        }
        Spacer(modifier = Modifier.height(12.dp))
    }
}

@Composable
private fun BannerBox(text: String, isError: Boolean) {
    Surface(
        shape = RoundedCornerShape(14.dp),
        color = if (isError) DustyRose.copy(alpha = 0.35f) else SoftSage.copy(alpha = 0.30f),
        border = BorderStroke(1.dp, if (isError) DeepBurgundy.copy(alpha = 0.45f) else CosmicLatte),
        modifier = Modifier.fillMaxWidth(),
    ) {
        Text(
            text = text,
            fontSize = 12.sp,
            fontWeight = FontWeight.Medium,
            color = if (isError) DeepBurgundy else EspressoCharcoal,
            modifier = Modifier.padding(12.dp),
        )
    }
}
