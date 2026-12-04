package com.sparsha.app.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.sparsha.app.data.remote.GamePayloadDto
import com.sparsha.app.ui.theme.CosmicLatte
import com.sparsha.app.ui.theme.DeepBurgundy
import com.sparsha.app.ui.theme.DustyRose
import com.sparsha.app.ui.theme.EspressoCharcoal
import com.sparsha.app.ui.theme.MochaCream
import com.sparsha.app.ui.theme.SoftSage
import com.sparsha.app.ui.theme.WarmIvory
import kotlinx.coroutines.delay

@Composable
fun MiniGameCard(
    game: GamePayloadDto,
    language: String,
    onAnother: (() -> Unit)? = null,
    onReturnToChat: (() -> Unit)? = null,
    onRoundScored: ((Boolean) -> Unit)? = null,
) {
    var selected by remember { mutableStateOf<String?>(null) }
    var typedGuess by remember { mutableStateOf("") }
    var showHint by remember { mutableStateOf(false) }
    var revealed by remember { mutableStateOf(false) }
    var scored by remember { mutableStateOf(false) }
    var memoryPhase by remember { mutableStateOf("memorizing") }
    var memorySeconds by remember { mutableIntStateOf(5) }
    var quizIdx by remember { mutableIntStateOf(0) }
    var quizScore by remember { mutableIntStateOf(0) }
    var quizChoice by remember { mutableStateOf<String?>(null) }

    val c = game.content

    fun resetRound() {
        selected = null
        typedGuess = ""
        showHint = false
        revealed = false
        scored = false
        memoryPhase = "memorizing"
        memorySeconds = c.revealSeconds ?: 5
        quizIdx = 0
        quizScore = 0
        quizChoice = null
    }

    LaunchedEffect(game.id) {
        resetRound()
    }

    LaunchedEffect(game.id, memoryPhase, memorySeconds) {
        if (game.gameType == "memory_challenge" && memoryPhase == "memorizing") {
            if (memorySeconds <= 0) {
                memoryPhase = "recall"
            } else {
                delay(1000L)
                memorySeconds -= 1
            }
        }
    }

    fun markScore(correct: Boolean) {
        if (!scored) {
            scored = true
            onRoundScored?.invoke(correct)
        }
    }

    Surface(
        shape = RoundedCornerShape(24.dp),
        color = MochaCream.copy(alpha = 0.85f),
        border = BorderStroke(1.dp, CosmicLatte),
        modifier = Modifier.fillMaxWidth(),
    ) {
        Column(
            modifier = Modifier.padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Surface(
                    shape = RoundedCornerShape(50),
                    color = DustyRose.copy(alpha = 0.45f),
                ) {
                    Text(
                        text = game.gameType.replace("_", " ").uppercase(),
                        fontSize = 11.sp,
                        fontWeight = FontWeight.Bold,
                        color = EspressoCharcoal,
                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp),
                    )
                }
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    OutlinedButton(onClick = { resetRound() }, shape = RoundedCornerShape(50)) {
                        Text(if (language == "te") "మళ్ళీ" else "Restart", fontSize = 11.sp, color = EspressoCharcoal)
                    }
                    if (onAnother != null) {
                        OutlinedButton(onClick = onAnother, shape = RoundedCornerShape(50)) {
                            Text(if (language == "te") "మరో ఆట" else "Another", fontSize = 11.sp, color = DeepBurgundy)
                        }
                    }
                }
            }

            when (game.gameType) {
                "would_you_rather" -> {
                    Text(
                        text = c.prompt.orEmpty(),
                        fontSize = 17.sp,
                        fontWeight = FontWeight.Bold,
                        color = EspressoCharcoal,
                    )
                    listOf("A" to c.optionA.orEmpty(), "B" to c.optionB.orEmpty()).forEach { (key, label) ->
                        val active = selected == key
                        Surface(
                            onClick = {
                                selected = key
                                markScore(true)
                            },
                            shape = RoundedCornerShape(16.dp),
                            color = if (active) DeepBurgundy else Color.White,
                            border = BorderStroke(1.dp, if (active) DeepBurgundy else CosmicLatte),
                            modifier = Modifier.fillMaxWidth(),
                        ) {
                            Text(
                                text = "$key. $label",
                                color = if (active) WarmIvory else EspressoCharcoal,
                                fontWeight = FontWeight.SemiBold,
                                fontSize = 14.sp,
                                modifier = Modifier.padding(14.dp),
                            )
                        }
                    }
                    if (selected != null && !c.followUp.isNullOrBlank()) {
                        Text(text = c.followUp, fontSize = 13.sp, color = EspressoCharcoal)
                    }
                }

                "memory_challenge" -> {
                    if (!c.title.isNullOrBlank()) {
                        Text(c.title, fontSize = 12.sp, fontWeight = FontWeight.Bold, color = DeepBurgundy)
                    }
                    if (memoryPhase == "memorizing") {
                        Text("${c.prompt.orEmpty()} ($memorySeconds s)", fontSize = 14.sp, fontWeight = FontWeight.SemiBold, color = EspressoCharcoal)
                        c.items.orEmpty().forEachIndexed { idx, item ->
                            Surface(shape = RoundedCornerShape(14.dp), color = Color.White, modifier = Modifier.fillMaxWidth()) {
                                Text("${idx + 1}. $item", fontWeight = FontWeight.Bold, color = EspressoCharcoal, modifier = Modifier.padding(12.dp))
                            }
                        }
                        Button(
                            onClick = { memoryPhase = "recall" },
                            colors = ButtonDefaults.buttonColors(containerColor = DeepBurgundy, contentColor = WarmIvory),
                        ) {
                            Text(if (language == "te") "దాచి సమాధానం చెప్పు" else "Ready — Hide & Recall")
                        }
                    } else {
                        Text(c.question.orEmpty(), fontSize = 16.sp, fontWeight = FontWeight.Bold, color = EspressoCharcoal)
                        c.options.orEmpty().forEach { opt ->
                            val isCorrect = (revealed || selected != null) && opt == c.answer
                            val isChosen = selected == opt
                            Surface(
                                onClick = {
                                    selected = opt
                                    revealed = true
                                    markScore(opt == c.answer)
                                },
                                shape = RoundedCornerShape(16.dp),
                                color = when {
                                    isCorrect -> SoftSage.copy(alpha = 0.55f)
                                    isChosen -> DustyRose.copy(alpha = 0.45f)
                                    else -> Color.White
                                },
                                border = BorderStroke(1.dp, CosmicLatte),
                                modifier = Modifier.fillMaxWidth(),
                            ) {
                                Text(opt, fontSize = 14.sp, fontWeight = FontWeight.SemiBold, color = EspressoCharcoal, modifier = Modifier.padding(14.dp))
                            }
                        }
                        if (revealed && !c.explanation.isNullOrBlank()) {
                            Text(c.explanation, fontSize = 12.sp, color = EspressoCharcoal)
                        }
                    }
                }

                "quick_quiz" -> {
                    val qs = c.questions.orEmpty()
                    if (!c.title.isNullOrBlank()) {
                        Text("${c.title} • Score: $quizScore / ${qs.size}", fontSize = 12.sp, fontWeight = FontWeight.Bold, color = DeepBurgundy)
                    }
                    if (quizIdx < qs.size) {
                        val item = qs[quizIdx]
                        Text("Question ${quizIdx + 1} of ${qs.size}", fontSize = 11.sp, color = EspressoCharcoal.copy(alpha = 0.7f))
                        Text(item.q, fontSize = 16.sp, fontWeight = FontWeight.Bold, color = EspressoCharcoal)
                        item.options.forEach { opt ->
                            val isRight = quizChoice != null && opt == item.answer
                            val chosen = quizChoice == opt
                            Surface(
                                onClick = {
                                    if (quizChoice == null) {
                                        quizChoice = opt
                                        if (opt == item.answer) quizScore += 1
                                    }
                                },
                                shape = RoundedCornerShape(16.dp),
                                color = when {
                                    isRight -> SoftSage.copy(alpha = 0.55f)
                                    chosen -> DustyRose.copy(alpha = 0.45f)
                                    else -> Color.White
                                },
                                border = BorderStroke(1.dp, CosmicLatte),
                                modifier = Modifier.fillMaxWidth(),
                            ) {
                                Text(opt, fontSize = 14.sp, fontWeight = FontWeight.SemiBold, color = EspressoCharcoal, modifier = Modifier.padding(14.dp))
                            }
                        }
                        if (quizChoice != null) {
                            Button(
                                onClick = {
                                    quizIdx += 1
                                    quizChoice = null
                                    if (quizIdx >= qs.size) markScore(quizScore >= (qs.size + 1) / 2)
                                },
                                colors = ButtonDefaults.buttonColors(containerColor = DeepBurgundy, contentColor = WarmIvory),
                            ) {
                                Text(if (quizIdx + 1 >= qs.size) "See Score" else "Next Question")
                            }
                        }
                    } else {
                        Surface(shape = RoundedCornerShape(14.dp), color = Color.White, modifier = Modifier.fillMaxWidth()) {
                            Text(
                                text = "Quiz Complete — $quizScore / ${qs.size}",
                                fontWeight = FontWeight.Bold,
                                color = DeepBurgundy,
                                modifier = Modifier.padding(14.dp),
                            )
                        }
                    }
                }

                "emoji_guess", "riddle", "word_game", "trivia" -> {
                    if (!c.emojis.isNullOrBlank()) {
                        Surface(shape = RoundedCornerShape(16.dp), color = Color.White, modifier = Modifier.fillMaxWidth()) {
                            Text(c.emojis, fontSize = 34.sp, textAlign = TextAlign.Center, modifier = Modifier.padding(vertical = 14.dp))
                        }
                    }
                    if (!c.seedWord.isNullOrBlank()) {
                        Surface(shape = RoundedCornerShape(12.dp), color = Color.White) {
                            Text(c.seedWord, fontWeight = FontWeight.Bold, color = DeepBurgundy, modifier = Modifier.padding(horizontal = 12.dp, vertical = 6.dp))
                        }
                    }
                    val mainText = c.question ?: c.prompt.orEmpty()
                    if (mainText.isNotBlank()) {
                        Text(mainText, fontSize = 17.sp, fontWeight = FontWeight.Bold, color = EspressoCharcoal)
                    }
                    if (!c.hint.isNullOrBlank()) {
                        if (!showHint) {
                            OutlinedButton(onClick = { showHint = true }) {
                                Text(if (language == "te") "హింట్ చూడండి" else "Show hint", color = DeepBurgundy)
                            }
                        } else {
                            Text("Hint: ${c.hint}", fontSize = 13.sp, color = EspressoCharcoal)
                        }
                    }
                    if ((game.gameType == "riddle" || game.gameType == "word_game") && !revealed) {
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                            OutlinedTextField(
                                value = typedGuess,
                                onValueChange = { typedGuess = it },
                                placeholder = { Text("Type guess...") },
                                singleLine = true,
                                modifier = Modifier.weight(1f),
                            )
                            Button(
                                onClick = {
                                    val clean = typedGuess.trim().lowercase()
                                    val hit = (c.acceptedWords.orEmpty().any { clean == it.lowercase() }) ||
                                        (!c.answer.isNullOrBlank() && c.answer.lowercase().contains(clean))
                                    if (hit) {
                                        revealed = true
                                        markScore(true)
                                    }
                                },
                                colors = ButtonDefaults.buttonColors(containerColor = DeepBurgundy, contentColor = WarmIvory),
                            ) {
                                Text("Check")
                            }
                        }
                    }
                    c.options.orEmpty().forEach { opt ->
                        val isAccepted = opt == c.answer || c.acceptedWords.orEmpty().any { it.equals(opt, ignoreCase = true) }
                        val isCorrect = (revealed || selected != null) && isAccepted
                        val isChosen = selected == opt
                        Surface(
                            onClick = {
                                selected = opt
                                revealed = true
                                markScore(isAccepted)
                            },
                            shape = RoundedCornerShape(16.dp),
                            color = when {
                                isCorrect -> SoftSage.copy(alpha = 0.55f)
                                isChosen -> DustyRose.copy(alpha = 0.45f)
                                else -> Color.White
                            },
                            border = BorderStroke(1.dp, CosmicLatte),
                            modifier = Modifier.fillMaxWidth(),
                        ) {
                            Text(opt, fontSize = 14.sp, fontWeight = FontWeight.SemiBold, color = EspressoCharcoal, modifier = Modifier.padding(14.dp))
                        }
                    }
                    if (revealed) {
                        Surface(shape = RoundedCornerShape(14.dp), color = Color.White, modifier = Modifier.fillMaxWidth()) {
                            Column(modifier = Modifier.padding(12.dp)) {
                                if (!c.answer.isNullOrBlank()) Text(c.answer, fontWeight = FontWeight.Bold, color = EspressoCharcoal)
                                if (!c.explanation.isNullOrBlank()) Text(c.explanation, fontSize = 12.sp, color = EspressoCharcoal)
                            }
                        }
                    }
                }

                "joke" -> {
                    Text(c.setup.orEmpty(), fontSize = 16.sp, fontWeight = FontWeight.Bold, color = EspressoCharcoal)
                    if (!revealed) {
                        Button(
                            onClick = {
                                revealed = true
                                markScore(true)
                            },
                            colors = ButtonDefaults.buttonColors(containerColor = DeepBurgundy, contentColor = WarmIvory),
                        ) {
                            Text(if (language == "te") "పంచ్‌లైన్ చూడండి" else "Show punchline")
                        }
                    } else {
                        Surface(shape = RoundedCornerShape(14.dp), color = Color.White) {
                            Text(c.punchline.orEmpty(), fontSize = 15.sp, fontWeight = FontWeight.Bold, color = DeepBurgundy, modifier = Modifier.padding(12.dp))
                        }
                    }
                }
            }

            if (onReturnToChat != null) {
                OutlinedButton(
                    onClick = onReturnToChat,
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(50),
                ) {
                    Text(
                        text = if (language == "te") "మళ్ళీ మన సంభాషణకు వెళ్దామా?" else "Back to conversation",
                        color = DeepBurgundy,
                        fontWeight = FontWeight.SemiBold,
                    )
                }
            }
        }
    }
}
