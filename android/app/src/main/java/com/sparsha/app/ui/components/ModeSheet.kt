package com.sparsha.app.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.KeyboardArrowDown
import androidx.compose.material.icons.rounded.Shield
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.sparsha.app.ui.theme.CosmicLatte
import com.sparsha.app.ui.theme.DeepBurgundy
import com.sparsha.app.ui.theme.DustyRose
import com.sparsha.app.ui.theme.EspressoCharcoal
import com.sparsha.app.ui.theme.MochaCream
import com.sparsha.app.ui.theme.SoftSage
import com.sparsha.app.ui.theme.WarmIvory

fun modeLabel(mode: String, language: String): String = when (mode) {
    "LISTENING" -> if (language == "te") "శ్రద్ధగా వింటోంది" else "Listening"
    "COMFORT" -> if (language == "te") "ఓదార్పు" else "Comfort"
    "PLAYFUL" -> if (language == "te") "సరదా విరామం" else "Playful"
    "ENGAGEMENT" -> if (language == "te") "సరదా ఆటలు" else "Engagement"
    "GUIDANCE" -> if (language == "te") "సలహా" else "Guidance"
    "QUIET" -> if (language == "te") "నిశ్శబ్దం" else "Quiet"
    "SAFETY" -> if (language == "te") "భద్రతా సహాయం" else "Safety Support"
    else -> if (language == "te") "సహచరుడు" else "Companion"
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ModePill(
    currentMode: String,
    language: String,
    humorEnabled: Boolean,
    onSelectMode: (String) -> Unit,
) {
    var showSheet by remember { mutableStateOf(false) }
    val isSafety = currentMode == "SAFETY"

    val pillColor = when (currentMode) {
        "LISTENING" -> SoftSage.copy(alpha = 0.45f)
        "COMFORT" -> DustyRose.copy(alpha = 0.40f)
        "SAFETY" -> DeepBurgundy
        else -> MochaCream
    }
    val textColor = if (isSafety) WarmIvory else EspressoCharcoal

    Surface(
        onClick = { showSheet = true },
        shape = RoundedCornerShape(50),
        color = pillColor,
        border = BorderStroke(1.dp, if (isSafety) DeepBurgundy else CosmicLatte),
    ) {
        Row(
            verticalAlignment = Alignment.CenterVertically,
            modifier = Modifier.padding(horizontal = 14.dp, vertical = 7.dp),
        ) {
            if (isSafety) {
                Icon(
                    imageVector = Icons.Rounded.Shield,
                    contentDescription = null,
                    tint = WarmIvory,
                    modifier = Modifier.padding(end = 6.dp),
                )
            }
            Text(
                text = modeLabel(currentMode, language),
                color = textColor,
                fontSize = 12.sp,
                fontWeight = FontWeight.SemiBold,
            )
            if (!isSafety) {
                Icon(
                    imageVector = Icons.Rounded.KeyboardArrowDown,
                    contentDescription = "Switch mode",
                    tint = EspressoCharcoal,
                )
            }
        }
    }

    if (showSheet) {
        ModalBottomSheet(
            onDismissRequest = { showSheet = false },
            containerColor = WarmIvory,
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 20.dp, vertical = 12.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                Text(
                    text = if (language == "te") "స్పర్శ ఎలా స్పందించాలో ఎంచుకోండి" else "Choose how Sparsha responds",
                    fontSize = 17.sp,
                    fontWeight = FontWeight.Bold,
                    color = EspressoCharcoal,
                )

                if (isSafety) {
                    Surface(
                        color = DustyRose.copy(alpha = 0.25f),
                        shape = RoundedCornerShape(18.dp),
                    ) {
                        Text(
                            text = if (language == "te") {
                                "ఈ సెషన్‌లో భద్రతా మోడ్ కొనసాగుతుంది. సిద్ధమైనప్పుడు కొత్త సెషన్ ప్రారంభించవచ్చు."
                            } else {
                                "Safety mode stays active for this session. Start a new session whenever you are ready."
                            },
                            modifier = Modifier.padding(16.dp),
                            color = EspressoCharcoal,
                            fontSize = 14.sp,
                        )
                    }
                } else {
                    val modes = listOf("LISTENING", "PLAYFUL", "ENGAGEMENT", "GUIDANCE", "QUIET")
                        .filter { (it != "PLAYFUL" && it != "ENGAGEMENT") || humorEnabled }
                    modes.forEach { candidate ->
                        val active = candidate == currentMode
                        Surface(
                            onClick = {
                                onSelectMode(candidate)
                                showSheet = false
                            },
                            shape = RoundedCornerShape(18.dp),
                            color = if (active) MochaCream else Color.White.copy(alpha = 0.85f),
                            border = BorderStroke(1.dp, if (active) DeepBurgundy else CosmicLatte),
                            modifier = Modifier.fillMaxWidth(),
                        ) {
                            Column(modifier = Modifier.padding(14.dp)) {
                                Text(
                                    text = modeLabel(candidate, language),
                                    fontWeight = FontWeight.Bold,
                                    color = EspressoCharcoal,
                                    fontSize = 14.sp,
                                )
                            }
                        }
                    }
                }
                Spacer(modifier = Modifier.height(20.dp))
            }
        }
    }
}
