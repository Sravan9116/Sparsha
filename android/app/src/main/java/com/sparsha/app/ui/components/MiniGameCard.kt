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
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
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

@Composable
fun MiniGameCard(
    game: GamePayloadDto,
    language: String,
    onAnother: (() -> Unit)? = null,
    onReturnToChat: (() -> Unit)? = null,
) {
    var selected by remember { mutableStateOf<String?>(null) }
    var showHint by remember { mutableStateOf(false) }
    var revealed by remember { mutableStateOf(false) }

    LaunchedEffect(game.id) {
        selected = null
        showHint = false
        revealed = false
    }

    val c = game.content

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
                if (onAnother != null) {
                    OutlinedButton(
                        onClick = onAnother,
                        shape = RoundedCornerShape(50),
                    ) {
                        Text(
                            text = if (language == "te") "మరో ఆట" else "Another",
                            fontSize = 12.sp,
                            color = DeepBurgundy,
                        )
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
                            onClick = { selected = key },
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
                        Text(
                            text = c.followUp,
                            fontSize = 13.sp,
                            color = EspressoCharcoal,
                        )
                    }
                }

                "emoji_guess", "riddle" -> {
                    if (!c.emojis.isNullOrBlank()) {
                        Surface(
                            shape = RoundedCornerShape(16.dp),
                            color = Color.White,
                            modifier = Modifier.fillMaxWidth(),
                        ) {
                            Text(
                                text = c.emojis,
                                fontSize = 34.sp,
                                textAlign = TextAlign.Center,
                                modifier = Modifier.padding(vertical = 14.dp),
                            )
                        }
                    }
                    if (!c.question.isNullOrBlank()) {
                        Text(
                            text = c.question,
                            fontSize = 17.sp,
                            fontWeight = FontWeight.Bold,
                            color = EspressoCharcoal,
                        )
                    }
                    if (!c.hint.isNullOrBlank()) {
                        if (!showHint) {
                            OutlinedButton(onClick = { showHint = true }) {
                                Text(if (language == "te") "హింట్ చూడండి" else "Show hint", color = DeepBurgundy)
                            }
                        } else {
                            Text(text = "💡 ${c.hint}", fontSize = 13.sp, color = EspressoCharcoal)
                        }
                    }
                    c.options.orEmpty().forEach { opt ->
                        val isCorrect = (revealed || selected != null) && opt == c.answer
                        val isChosen = selected == opt
                        Surface(
                            onClick = {
                                selected = opt
                                revealed = true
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
                            Text(
                                text = opt,
                                fontSize = 14.sp,
                                fontWeight = FontWeight.SemiBold,
                                color = EspressoCharcoal,
                                modifier = Modifier.padding(14.dp),
                            )
                        }
                    }
                    if (revealed) {
                        Surface(shape = RoundedCornerShape(14.dp), color = Color.White) {
                            Column(modifier = Modifier.padding(12.dp)) {
                                Text(c.answer.orEmpty(), fontWeight = FontWeight.Bold, color = EspressoCharcoal)
                                if (!c.explanation.isNullOrBlank()) {
                                    Text(c.explanation, fontSize = 12.sp, color = EspressoCharcoal)
                                }
                            }
                        }
                    }
                }

                "joke" -> {
                    Text(
                        text = c.setup.orEmpty(),
                        fontSize = 16.sp,
                        fontWeight = FontWeight.Bold,
                        color = EspressoCharcoal,
                    )
                    if (!revealed) {
                        Button(
                            onClick = { revealed = true },
                            colors = ButtonDefaults.buttonColors(containerColor = DeepBurgundy, contentColor = WarmIvory),
                        ) {
                            Text(if (language == "te") "పంచ్‌లైన్ చూడండి" else "Show punchline")
                        }
                    } else {
                        Surface(shape = RoundedCornerShape(14.dp), color = Color.White) {
                            Text(
                                text = c.punchline.orEmpty(),
                                fontSize = 15.sp,
                                fontWeight = FontWeight.Bold,
                                color = DeepBurgundy,
                                modifier = Modifier.padding(12.dp),
                            )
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
