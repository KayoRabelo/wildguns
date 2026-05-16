<?php
header('Access-Control-Allow-Origin: *');
if (isset($_POST['html'])) {
    // Salva o HTML com data hora
    file_put_contents("wg_log.txt", "<!-- LOG WG GERADO -->\n" . $_POST['html']);
    echo "OK";
} else {
    echo "SEM DADOS";
}
?>
